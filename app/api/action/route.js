import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { collect } from '../../../lib/research';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function plusDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

async function runResearchTask(q, task) {
  const params = task.params || {};
  await q`UPDATE tasks SET status = 'running', started_at = now() WHERE id = ${task.id}`;
  try {
    const { items, log, scanned } = await collect(params);
    let stored = 0;
    for (const it of items) {
      const rows = await q`INSERT INTO findings (task_id, role_id, title, org, country, sector, summary, source_url, source_name, published_at, confidence)
        VALUES (${task.id}, 'researcher', ${it.title}, ${it.org || ''}, ${it.country || ''}, ${it.sector || ''},
                ${(it.summary || '').slice(0, 900)}, ${it.url}, ${it.source_name || ''}, ${it.published || null}, 'headline')
        ON CONFLICT (source_url) DO NOTHING
        RETURNING id`;
      stored += rows.length;
    }
    const ok = log.filter((l) => l.ok);
    const failed = log.filter((l) => !l.ok);
    const summary = `Scanned ${scanned} items from ${ok.length} source(s); stored ${stored} new finding(s).` +
      (failed.length ? ' Failed: ' + failed.map((f) => f.source + ' (' + f.error + ')').join('; ') : '');
    await q`UPDATE tasks SET status = 'done', finished_at = now(), items = ${stored}, summary = ${summary} WHERE id = ${task.id}`;
    return { ok: true, stored, summary, log };
  } catch (e) {
    await q`UPDATE tasks SET status = 'failed', finished_at = now(), error = ${e.message} WHERE id = ${task.id}`;
    return { ok: false, error: e.message };
  }
}

async function generateBrief(q) {
  const [leads, findings, tasks, ledger] = await Promise.all([
    q`SELECT * FROM leads ORDER BY (next_date IS NULL), next_date LIMIT 200`,
    q`SELECT count(*)::int AS n FROM findings WHERE status = 'new'`,
    q`SELECT count(*)::int AS n FROM tasks WHERE status IN ('queued','running')`,
    q`SELECT kind, coalesce(sum(amount),0)::numeric AS total FROM ledger GROUP BY kind`,
  ]);
  const today = todayISO();
  const overdue = leads.filter((l) => l.next_date && String(l.next_date).slice(0, 10) < today);
  const dueToday = leads.filter((l) => l.next_date && String(l.next_date).slice(0, 10) === today);
  const noNext = leads.filter((l) => !l.next_action || !l.next_date);
  const money = ledger.map((r) => `${r.kind} ${Number(r.total).toFixed(2)}`).join(', ') || 'nothing recorded';
  const lines = [];
  lines.push(`D11 daily brief — ${today}`);
  lines.push('');
  lines.push(`Pipeline: ${leads.length} lead(s). ${overdue.length} late, ${dueToday.length} due today, ${noNext.length} without a next action.`);
  for (const l of overdue.slice(0, 8)) lines.push(`  LATE  ${l.company} — ${l.next_action || 'no action set'} (${String(l.next_date).slice(0, 10)})`);
  for (const l of dueToday.slice(0, 8)) lines.push(`  TODAY ${l.company} — ${l.next_action || 'no action set'}`);
  for (const l of noNext.slice(0, 5)) lines.push(`  NO NEXT STEP ${l.company} — give it an action and a date`);
  lines.push('');
  lines.push(`Research: ${findings[0].n} new finding(s) waiting to be triaged.`);
  lines.push(`Work queue: ${tasks[0].n} task(s) queued or running.`);
  lines.push(`Money: ${money}.`);
  const body = lines.join('\n');
  const rows = await q`INSERT INTO briefs (body) VALUES (${body}) RETURNING id`;
  return { id: rows[0].id, body };
}

export async function POST(request) {
  try {
    await ensureDb();
    const q = sql();
    const b = await request.json();
    const type = b.type;

    if (type === 'task.create') {
      const roleId = String(b.roleId || '').trim();
      if (!roleId) return NextResponse.json({ error: 'roleId is required' }, { status: 400 });
      const title = String(b.title || '').trim() || 'Untitled task';
      const params = b.params || {};
      const rows = await q`INSERT INTO tasks (role_id, title, target, params, created_by)
        VALUES (${roleId}, ${title}, ${b.target || ''}, ${JSON.stringify(params)}::jsonb, ${b.createdBy || 'founder'})
        RETURNING *`;
      if (b.runNow) {
        const res = await runResearchTask(q, rows[0]);
        return NextResponse.json({ task: { ...rows[0], status: res.ok ? 'done' : 'failed' }, run: res });
      }
      return NextResponse.json({ task: rows[0] }, { status: 201 });
    }

    if (type === 'task.run') {
      const rows = await q`SELECT * FROM tasks WHERE id = ${b.id}`;
      if (!rows.length) return NextResponse.json({ error: 'Task not found' }, { status: 404 });
      const task = rows[0];
      if (task.role_id === 'researcher') {
        const res = await runResearchTask(q, task);
        return NextResponse.json(res);
      }
      if (task.role_id === 'secretary') {
        const brief = await generateBrief(q);
        await q`UPDATE tasks SET status = 'done', finished_at = now(), summary = 'Daily brief generated' WHERE id = ${task.id}`;
        return NextResponse.json({ ok: true, brief });
      }
      return NextResponse.json({
        ok: false,
        needsAgent: true,
        message: 'This role needs the Instinct agent to execute it. The task stays queued; nothing is faked in the app.',
      }, { status: 202 });
    }

    if (type === 'brief.generate') {
      const brief = await generateBrief(q);
      return NextResponse.json({ ok: true, brief });
    }

    if (type === 'finding.promote') {
      const rows = await q`SELECT * FROM findings WHERE id = ${b.id}`;
      if (!rows.length) return NextResponse.json({ error: 'Finding not found' }, { status: 404 });
      const f = rows[0];
      const fallbackCompany = (f.title || '').slice(0, 90);
      const lead = await q`INSERT INTO leads (company, contact, role_title, country, stage, next_action, next_date, owner, source_url, finding_id, notes)
        VALUES (${b.company || f.org || fallbackCompany}, ${b.contact || ''}, ${b.roleTitle || ''}, ${b.country || f.country || ''},
                ${b.stage || 'New'}, ${b.nextAction || 'Open the source, name the company and decide the offer'}, ${b.nextDate || plusDays(2)},
                'Forge', ${f.source_url}, ${f.id}, ${b.notes || f.title})
        RETURNING *`;
      await q`UPDATE findings SET status = 'promoted' WHERE id = ${f.id}`;
      return NextResponse.json({ lead: lead[0] }, { status: 201 });
    }

    if (type === 'finding.reject') {
      await q`UPDATE findings SET status = 'rejected' WHERE id = ${b.id}`;
      return NextResponse.json({ ok: true });
    }

    if (type === 'lead.save') {
      if (b.id) {
        const rows = await q`UPDATE leads SET company = ${b.company}, contact = ${b.contact || ''}, role_title = ${b.roleTitle || ''},
          country = ${b.country || ''}, stage = ${b.stage || 'New'}, next_action = ${b.nextAction || ''},
          next_date = ${b.nextDate || null}, notes = ${b.notes || ''}, updated_at = now()
          WHERE id = ${b.id} RETURNING *`;
        if (!rows.length) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
        return NextResponse.json({ lead: rows[0] });
      }
      if (!b.company) return NextResponse.json({ error: 'company is required' }, { status: 400 });
      const rows = await q`INSERT INTO leads (company, contact, role_title, country, stage, next_action, next_date, owner, source_url, notes)
        VALUES (${b.company}, ${b.contact || ''}, ${b.roleTitle || ''}, ${b.country || ''}, ${b.stage || 'New'},
                ${b.nextAction || ''}, ${b.nextDate || null}, 'Forge', ${b.sourceUrl || ''}, ${b.notes || ''})
        RETURNING *`;
      return NextResponse.json({ lead: rows[0] }, { status: 201 });
    }

    if (type === 'note.save') {
      if (!b.key || !b.value) return NextResponse.json({ error: 'key and value are required' }, { status: 400 });
      const rows = await q`INSERT INTO notes (key, value, tags, updated_by)
        VALUES (${b.key}, ${b.value}, ${b.tags || ''}, ${b.updatedBy || 'Atlas'}) RETURNING *`;
      return NextResponse.json({ note: rows[0] }, { status: 201 });
    }

    if (type === 'ledger.save') {
      const rows = await q`INSERT INTO ledger (kind, label, amount, currency, counterparty, due_date, status, source)
        VALUES (${b.kind || 'expense'}, ${b.label}, ${Number(b.amount) || 0}, ${b.currency || 'USD'},
                ${b.counterparty || ''}, ${b.dueDate || null}, ${b.status || 'open'}, ${b.source || ''})
        RETURNING *`;
      return NextResponse.json({ entry: rows[0] }, { status: 201 });
    }

    if (type === 'hr.save') {
      const rows = await q`INSERT INTO hr_needs (role_title, why, cost_note, priority, status)
        VALUES (${b.roleTitle}, ${b.why || ''}, ${b.costNote || ''}, ${b.priority || 'medium'}, ${b.status || 'open'})
        RETURNING *`;
      return NextResponse.json({ need: rows[0] }, { status: 201 });
    }

    if (type === 'draft.save') {
      const rows = await q`INSERT INTO drafts (role_id, lead_id, kind, language, title, body, status)
        VALUES (${b.roleId || 'marketing'}, ${b.leadId || null}, ${b.kind || 'offer'}, ${b.language || 'en'},
                ${b.title}, ${b.body}, ${b.status || 'draft'}) RETURNING *`;
      return NextResponse.json({ draft: rows[0] }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unknown action type' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
