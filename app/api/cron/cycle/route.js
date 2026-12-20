import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../../lib/db';
import { collect } from '../../../../lib/research';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The daily cycle, run unattended before Najib wakes:
// Sage researches -> Forge moves every lead forward -> Meridian drafts -> Ledger checks -> Atlas writes the brief.
// Every step stores its output and its own log line. Nothing sends, signs or pays.

const DAY = 86400000;
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (n) => isoDay(Date.now() + n * DAY);
const fr = (d) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });

async function ensureRuns(q) {
  await q`CREATE TABLE IF NOT EXISTS cycle_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    status text NOT NULL DEFAULT 'running',
    steps jsonb NOT NULL DEFAULT '[]'::jsonb,
    brief_id uuid
  )`;
}

function letterFor(lead) {
  return ['Bonjour,', '',
    'D11 Group travaille entre le Maroc et le Golfe : nous mettons en relation des programmes immobiliers marocains avec des acheteurs et des investisseurs de la region. Nous ne sommes ni promoteur ni intermediaire financier.',
    '', 'Nous avons suivi ' + lead.company + (lead.source_url ? ' (source : ' + lead.source_url + ')' : '') + '.',
    '', 'Si un canal d acheteurs qualifies vous est utile, nous pouvons vous presenter en quinze minutes notre maniere de travailler. Nous ne demandons rien avant qu un dossier vous interesse.',
    '', 'Bien cordialement,', 'Najib Lafqui', 'Fondateur, D11 Group', 'info@omega7th.com', 'WhatsApp +447535998963'].join('\n');
}

export async function GET(request) {
  const started = Date.now();
  const steps = [];
  const log = (role, line, n) => steps.push({ role, line, n: n === undefined ? null : n, at: new Date().toISOString() });
  try {
    await ensureDb();
    const q = sql();
    const url = new URL(request.url);
    const key = url.searchParams.get('key') || '';
    const rows = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!rows.length || !key || rows[0].value !== key) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    await ensureRuns(q);
    const run = await q`INSERT INTO cycle_runs (status) VALUES ('running') RETURNING id`;
    const runId = run[0].id;
    const today = isoDay(Date.now());

    // 1. SAGE - research the fixed targets
    let newFindings = 0, scannedAll = 0, feedsOk = 0;
    const targets = await q`SELECT * FROM targets WHERE active = true ORDER BY created_at`;
    for (const t of targets) {
      if (Date.now() - started > 32000) { log('sage', 'Budget de temps atteint: ' + t.name + ' reporte a la prochaine ronde.', 0); break; }
      const task = await q`INSERT INTO tasks (role_id, title, target, params, created_by, status, started_at)
        VALUES ('researcher', ${'Ronde du jour: ' + t.name}, ${t.name}, ${JSON.stringify(t.params || {})}::jsonb, 'cycle', 'running', now()) RETURNING id`;
      try {
        const { items, log: feedLog, scanned } = await collect(t.params || {});
        let stored = 0;
        for (const it of items) {
          const ins = await q`INSERT INTO findings (task_id, role_id, title, org, country, sector, summary, source_url, source_name, published_at, confidence)
            VALUES (${task[0].id}, 'researcher', ${it.title}, ${it.org || ''}, ${it.country || ''}, ${it.sector || ''},
                    ${(it.summary || '').slice(0, 900)}, ${it.url}, ${it.source_name || ''}, ${it.published || null}, 'headline')
            ON CONFLICT (source_url) DO NOTHING RETURNING id`;
          stored += ins.length;
        }
        newFindings += stored; scannedAll += scanned; feedsOk += feedLog.filter((l) => l.ok).length;
        await q`UPDATE tasks SET status = 'done', finished_at = now(), items = ${stored}, summary = ${'scanned ' + scanned + ', stored ' + stored} WHERE id = ${task[0].id}`;
        log('sage', t.name + ': ' + scanned + ' items lus, ' + stored + ' nouveau(x) signal(aux).', stored);
      } catch (e) {
        await q`UPDATE tasks SET status = 'failed', finished_at = now(), error = ${String(e.message).slice(0, 300)} WHERE id = ${task[0].id}`;
        log('sage', t.name + ' a echoue: ' + String(e.message).slice(0, 120), 0);
      }
    }

    // 2. FORGE - every new finding becomes a lead, every lead gets a next action and a date
    const fresh = await q`SELECT * FROM findings WHERE status = 'new' ORDER BY created_at DESC LIMIT 12`;
    let newLeads = 0;
    for (const f of fresh) {
      const org = String(f.org || '').trim();
      if (org.length < 3) { await q`UPDATE findings SET status = 'triaged' WHERE id = ${f.id}`; continue; }
      const exists = await q`SELECT id FROM leads WHERE lower(company) = lower(${org}) LIMIT 1`;
      if (!exists.length) {
        await q`INSERT INTO leads (company, country, stage, next_action, next_date, source_url, finding_id, notes)
          VALUES (${org}, ${f.country || ''}, 'New', 'Qualifier: lire la source et identifier la bonne personne.', ${addDays(3)}, ${f.source_url}, ${f.id}, ${'Trouve par Sage le ' + fr(Date.now())})`;
        newLeads++;
      }
      await q`UPDATE findings SET status = 'triaged' WHERE id = ${f.id}`;
    }
    log('forge', fresh.length + ' signal(aux) traite(s), ' + newLeads + ' nouveau(x) prospect(s) cree(s).', newLeads);

    const leads = await q`SELECT * FROM leads ORDER BY (next_date IS NULL), next_date`;
    let moved = 0, escalated = 0;
    const late = [];
    for (const l of leads) {
      const d = l.next_date ? isoDay(l.next_date) : null;
      const past = d && d < today;
      if (past) {
        late.push(l);
        await q`UPDATE leads SET next_action = ${'EN RETARD depuis le ' + d + ' : ' + (l.next_action || 'aucune action notee') + ' -> decider: relancer ou abandonner.'},
          next_date = ${addDays(1)}, updated_at = now() WHERE id = ${l.id}`;
        escalated++;
      } else if (!l.next_action || !d) {
        await q`UPDATE leads SET next_action = ${'Lire la source, confirmer la personne et decider ce que D11 propose.'},
          next_date = ${addDays(3)}, updated_at = now() WHERE id = ${l.id}`;
        moved++;
      }
    }
    log('forge', moved + ' prospect(s) remis en mouvement, ' + escalated + ' en retard escalade(s) en tete du brief.', moved + escalated);

    // 3. MERIDIAN - a draft for every lead that has none
    const bare = await q`SELECT l.* FROM leads l WHERE NOT EXISTS (SELECT 1 FROM drafts d WHERE d.lead_id = l.id)
      ORDER BY l.created_at DESC LIMIT 6`;
    let drafted = 0;
    for (const l of bare) {
      await q`INSERT INTO drafts (role_id, lead_id, kind, language, title, body, status)
        VALUES ('marketing', ${l.id}, 'letter', 'fr', ${'Lettre - ' + l.company}, ${letterFor(l)}, 'draft')`;
      drafted++;
    }
    const waiting = await q`SELECT count(*)::int AS n FROM drafts WHERE status NOT IN ('sent','approved')`;
    log('meridian', drafted + ' lettre(s) redigee(s), ' + waiting[0].n + ' en attente de ton accord.', drafted);

    // 4. LEDGER - check what is known, book nothing on its own
    const led = await q`SELECT count(*)::int AS n, coalesce(sum(abs(amount)),0)::numeric AS total FROM ledger WHERE status <> 'paid'`;
    const due = await q`SELECT count(*)::int AS n FROM ledger WHERE status <> 'paid' AND due_date IS NOT NULL AND due_date < ${today}`;
    log('ledger', led[0].n + ' ligne(s) ouverte(s), ' + Number(led[0].total).toFixed(0) + ' au total, ' + due[0].n + ' en retard. Rien est comptabilise sans ta validation.', led[0].n);

    // 5. ATLAS - the brief he reads first, in Darija
    const topFindings = await q`SELECT title FROM findings ORDER BY created_at DESC LIMIT 3`;
    const held = await q`SELECT count(*)::int AS n FROM drafts WHERE status NOT IN ('sent','approved')`;
    const ready = await q`SELECT l.company, l.stage, l.contact, l.source_url, l.notes,
        (SELECT count(*)::int FROM findings f WHERE lower(f.org) = lower(l.company)) AS finds
      FROM leads l WHERE EXISTS (SELECT 1 FROM drafts d WHERE d.lead_id = l.id AND d.status NOT IN ('sent','approved'))`;
    const stageWeight = (st) => {
      const x = String(st || '').toLowerCase();
      if (/negocia|closing|sign/.test(x)) return 5;
      if (/proposal|offer|devis/.test(x)) return 4;
      if (/meeting|call|contact|rdv/.test(x)) return 3;
      if (/qualif/.test(x)) return 2;
      return 1;
    };
    const ranked = ready.map((l) => ({
      company: l.company,
      score: stageWeight(l.stage) * 2 + (l.contact ? 4 : 0) + (l.source_url ? 3 : 0) +
        Math.min(Number(l.finds) || 0, 3) + (String(l.notes || '').length > 20 ? 1 : 0),
    })).sort((a, b) => b.score - a.score);
    const three = ranked.slice(0, 3).map((r) => r.company);
    const rest = Math.max(0, ranked.length - 3);

    const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'];
    const now = new Date();
    const lines = [];
    lines.push('D11 — بريف نهار ' + WD[now.getDay()] + ' ' + now.getDate() + ' ' + MO[now.getMonth()]);
    lines.push('');
    lines.push('لقينا: ' + newFindings + ' إشارة جديدة من ' + feedsOk + ' مصادر، قرىنا ' + scannedAll + ' خبر.' +
      (topFindings.length ? ' ' + topFindings.map((f) => f.title.slice(0, 80)).join(' | ') : ''));
    lines.push('تحرك: ' + moved + ' ملف تحرك، ' + newLeads + ' ملف جديد، ' + escalated + ' تأخر.');
    lines.push('متأخر: ' + (late.length ? late.slice(0, 5).map((l) => l.company + ' (' + isoDay(l.next_date) + ')').join('، ') : 'ما كاين حتى ملف متأخر.'));
    lines.push('كيتسناك: ' + (three.length ? three.join('، ') : 'حتى شي برية') + ' واجدين للمصادقة' +
      (rest ? '، و' + rest + ' آخرين واجدين من بعدهم' : '') + '.');
    const decision = held[0].n
      ? 'صادق على ' + (three[0] || 'البرية') + ' باش نبداو، حتى شي حاجة ما كتخرج بلا موافقتك.'
      : (late.length ? 'قرر ف ' + late[0].company + ' اللي متأخر من ' + isoDay(late[0].next_date) + '.' : 'ما كاين حتى شي حاجة كتحبس اليوم.');
    lines.push('قرار اليوم: ' + decision);
    const body = lines.join('\n');
    const ins = await q`INSERT INTO briefs (body) VALUES (${body}) RETURNING id`;
    log('atlas', 'Brief ecrit: ' + newFindings + ' signaux, ' + moved + ' mouvements, ' + late.length + ' retards, ' + held[0].n + ' pieces en attente.', null);

    await q`UPDATE cycle_runs SET status = 'done', finished_at = now(), steps = ${JSON.stringify(steps)}::jsonb, brief_id = ${ins[0].id} WHERE id = ${runId}`;
    return NextResponse.json({ ok: true, runId, briefId: ins[0].id, brief: body, steps, ms: Date.now() - started });
  } catch (e) {
    try {
      const q = sql();
      await q`UPDATE cycle_runs SET status = 'failed', finished_at = now(), steps = ${JSON.stringify(steps)}::jsonb WHERE status = 'running'`;
    } catch (e2) {}
    return NextResponse.json({ error: e.message, steps }, { status: 500 });
  }
}
