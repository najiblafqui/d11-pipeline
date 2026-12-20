import { NextResponse } from 'next/server';
import { sql, ensureDb, leadApi, findingApi, taskApi, iso } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureDb();
    const q = sql();
    const [roles, targets, tasks, findings, leads, notes, ledger, hr, briefs, drafts] = await Promise.all([
      q`SELECT * FROM roles ORDER BY position`,
      q`SELECT id, name, params, active FROM targets ORDER BY created_at`,
      q`SELECT * FROM tasks ORDER BY created_at DESC LIMIT 30`,
      q`SELECT * FROM findings ORDER BY created_at DESC LIMIT 60`,
      q`SELECT * FROM leads ORDER BY (next_date IS NULL), next_date, created_at DESC LIMIT 100`,
      q`SELECT * FROM notes ORDER BY updated_at DESC LIMIT 60`,
      q`SELECT * FROM ledger ORDER BY created_at DESC LIMIT 60`,
      q`SELECT * FROM hr_needs ORDER BY created_at DESC LIMIT 40`,
      q`SELECT * FROM briefs ORDER BY created_at DESC LIMIT 3`,
      q`SELECT * FROM drafts ORDER BY created_at DESC LIMIT 40`,
    ]);
    let sentLetters = [];
    try {
      sentLetters = await q`SELECT id, company, email, subject, message_id, sent_at FROM sent_letters ORDER BY sent_at DESC LIMIT 50`;
    } catch (e) {}
    let lastCycle = null;
    try {
      const c = await q`SELECT id, started_at, finished_at, status, steps, brief_id FROM cycle_runs ORDER BY started_at DESC LIMIT 1`;
      if (c.length) lastCycle = { id: c[0].id, startedAt: c[0].started_at, finishedAt: c[0].finished_at, status: c[0].status, steps: c[0].steps || [], briefId: c[0].brief_id };
    } catch (e) {}

    return NextResponse.json({
      roles,
      targets,
      tasks: tasks.map(taskApi),
      findings: findings.map(findingApi),
      leads: leads.map(leadApi),
      notes: notes.map((n) => ({ id: n.id, key: n.key, value: n.value, tags: n.tags || '', updatedBy: n.updated_by, updatedAt: n.updated_at })),
      ledger: ledger.map((l) => ({ id: l.id, kind: l.kind, label: l.label, amount: Number(l.amount), currency: l.currency, counterparty: l.counterparty || '', dueDate: iso(l.due_date), status: l.status, source: l.source || '' })),
      hr: hr.map((h) => ({ id: h.id, roleTitle: h.role_title, why: h.why || '', costNote: h.cost_note || '', priority: h.priority, status: h.status })),
      briefs: briefs.map((b) => ({ id: b.id, body: b.body, createdAt: b.created_at })),
      lastCycle,
      sentLetters: (sentLetters || []).map((x) => ({ id: x.id, company: x.company, email: x.email, subject: x.subject, messageId: x.message_id, sentAt: x.sent_at })),
      drafts: drafts.map((d) => ({ id: d.id, roleId: d.role_id, kind: d.kind, language: d.language, title: d.title, body: d.body, status: d.status, createdAt: d.created_at })),
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
