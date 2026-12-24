import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../../lib/db';
import { collectSources } from '../../../../lib/research';
import { COUNTERPARTY_SOURCES } from '../../../../lib/sources';
import { verifyAddress } from '../../../../lib/address';
import { ensureFunds, checkFund } from '../../../../lib/fundcheck';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The daily cycle, run unattended before Najib wakes:
// Sage researches -> Forge moves every lead forward -> Meridian drafts -> Ledger checks -> Atlas writes the brief.
// Every step stores its output and its own log line. Nothing sends, signs or pays.

const DAY = 86400000;
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (n) => isoDay(Date.now() + n * DAY);
const fr = (d) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });

// A brand domain is only the counterparty's own when the page itself names the company.
const ALTERNATE_SITES = [{ match: 'Palmeraie', site: 'https://www.palmeraieimmobilier.ma' }];

async function ensureMail(q) {
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_source_url text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_source_title text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_read_at timestamptz`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_status text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS email_reason text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS site text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_url text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_title text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_action text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_status text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_ref text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS form_at timestamptz`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS phone text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS phone_url text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS route text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS delivery_status text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS outreach_hold text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_status text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_note text DEFAULT ''`;
  await q`ALTER TABLE leads ADD COLUMN IF NOT EXISTS reply_at timestamptz`;

  // A lead's own site comes from the official source it was found on, never from the page that mentioned it.
  for (const src of COUNTERPARTY_SOURCES) {
    const key = String(src.name).split(' — ')[0].split(' (')[0].trim();
    if (!key) continue;
    await q`UPDATE leads SET site = ${'https://' + src.official}
      WHERE coalesce(site, '') = '' AND company ILIKE ${'%' + key + '%'}`;
  }
  // An address recorded from a third-party page (a news site, a directory) is not the counterparty's address: drop it.
  await q`UPDATE leads SET email = '', email_status = '', email_source_url = '', email_source_title = '',
      email_reason = 'cleared: the address was not published on the counterparty own site'
    WHERE coalesce(site, '') <> '' AND coalesce(email_source_url, '') <> ''
      AND email_status = 'verified'
      AND position(regexp_replace(regexp_replace(site, '^https?://', ''), '/.*$', '') in email_source_url) = 0`;
  await q`CREATE TABLE IF NOT EXISTS sent_letters (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id uuid,
    draft_id uuid,
    company text NOT NULL,
    email text NOT NULL,
    subject text DEFAULT '',
    message_id text DEFAULT '',
    sent_at timestamptz NOT NULL DEFAULT now(),
    sent_by text DEFAULT 'atlas'
  )`;
}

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
    'Je m appelle Najib Lafqui. J ai travaille quinze ans dans l immobilier du Golfe, dont plusieurs annees chez DAMAC, puis j ai monte mon propre cabinet de courtage. Aujourd hui je travaille entre le Maroc et le Golfe : je mets en relation des programmes immobiliers marocains avec des acheteurs et des investisseurs de la region.',
    '', 'Je ne suis ni promoteur ni intermediaire financier, et D11 Group n est pas encore une societe immatriculee. Ce que je propose, c est mon travail personnel et mon reseau.',
    '', 'J ai suivi ' + lead.company + (lead.source_url ? ' (source : ' + lead.source_url + ')' : '') + '.',
    '', 'Si un canal d acheteurs qualifies vous est utile, nous pouvons en parler quinze minutes. Je ne demande rien avant qu un dossier vous interesse.',
    '', 'Bien cordialement,', 'Najib Lafqui', 'info@omega7th.com', 'WhatsApp +447535998963'].join('\n');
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
    await ensureMail(q);
    const run = await q`INSERT INTO cycle_runs (status) VALUES ('running') RETURNING id`;
    const runId = run[0].id;
    const today = isoDay(Date.now());

    // 1. SAGE - the official pages of named organisations: developers, funds, agencies, public buyers
    const { items: srcItems, log: srcLog } = await collectSources(COUNTERPARTY_SOURCES);
    let newFindings = 0;
    for (const it of srcItems) {
      const ins = await q`INSERT INTO findings (role_id, title, org, country, sector, summary, source_url, source_name, confidence)
        VALUES ('researcher', ${it.title}, ${it.org}, ${it.country}, ${it.sector},
                ${(it.summary || '').slice(0, 900)}, ${it.url}, ${it.source_name || ''}, 'official')
        ON CONFLICT (source_url) DO NOTHING RETURNING id`;
      newFindings += ins.length;
    }
    const scannedAll = srcItems.length;
    const feedsOk = srcLog.filter((l) => l.found > 0).length;
    log('sage', srcLog.map((l) => l.source + ' ' + l.found).join(' · '), newFindings);

    // 2. FORGE - every new finding becomes a lead, every lead gets a next action and a date
    const fresh = await q`SELECT * FROM findings WHERE status = 'new' ORDER BY created_at DESC LIMIT 12`;
    let newLeads = 0;
    for (const f of fresh) {
      const org = String(f.org || '').trim();
      if (org.length < 3) { await q`UPDATE findings SET status = 'triaged' WHERE id = ${f.id}`; continue; }
      const exists = await q`SELECT id FROM leads WHERE lower(company) = lower(${org}) LIMIT 1`;
      if (!exists.length) {
        const own = String(f.source_name || '').includes('.') ? 'https://' + String(f.source_name).replace(/^https?:\/\//, '') : '';
        await q`INSERT INTO leads (company, country, stage, next_action, next_date, source_url, finding_id, notes, site)
          VALUES (${org}, ${f.country || ''}, 'New', 'Lire la page officielle, identifier la personne, verifier une adresse officielle.', ${addDays(3)}, ${f.source_url}, ${f.id}, ${'Site officiel: ' + (own || 'inconnu') + ' — trouve par Sage le ' + fr(Date.now())}, ${own})`;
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

    // 2b. VERIFY - how can this counterparty actually be reached, from its own pages?
    // Email first, then a contact form, then a published switchboard number. Nothing guessed.
    let verified = 0, unpublished = 0;
    const toCheck = await q`SELECT id, company, source_url, site FROM leads
      WHERE coalesce(route, '') = '' ORDER BY created_at DESC LIMIT 5`;
    for (const l of toCheck) {
      if (Date.now() - started > 34000) break;
      let r = null;
      const candidates = [l.site, ...ALTERNATE_SITES.filter((a) => String(l.company || '').includes(a.match)).map((a) => a.site)]
        .filter(Boolean);
      for (const c of candidates) {
        try {
          const got = await verifyAddress(c, l.company);
          if (!r) r = got;
          if (got.status === 'verified') { r = got; break; }
          // a brand domain only counts when the page names the company
          if (c !== l.site && got.named) { r = got; await q`UPDATE leads SET site = ${c} WHERE id = ${l.id}`; break; }
        } catch (e) {
          if (!r) r = { status: 'not published', reason: 'check failed: ' + e.message, readAt: new Date().toISOString() };
        }
      }
      if (!r) r = { status: 'not published', reason: 'no official site recorded for this counterparty', readAt: new Date().toISOString() };
      const route = r.status === 'verified' ? 'email' : (r.form ? 'form' : (r.phone ? 'phone' : 'none'));
      const reason = r.status === 'verified' ? ''
        : (route === 'none' ? (r.reason || 'no email, no form, no published number on its own pages')
          : 'no mailbox published; reached by ' + route + ' on its own site');
      if (r.status === 'verified') verified++; else unpublished++;
      await q`UPDATE leads SET
          email = ${r.status === 'verified' ? r.email : ''},
          email_source_url = ${r.status === 'verified' ? r.url : ''},
          email_source_title = ${r.status === 'verified' ? (r.title || '') : ''},
          email_status = ${r.status === 'verified' ? 'verified' : 'not published'},
          email_reason = ${reason},
          email_read_at = now(),
          form_url = ${r.form ? r.form.url : ''},
          form_title = ${r.form ? (r.form.title || '') : ''},
          form_action = ${r.form ? r.form.action : ''},
          phone = ${r.phone ? r.phone.number : ''},
          phone_url = ${r.phone ? r.phone.url : ''},
          route = ${route},
          updated_at = now()
        WHERE id = ${l.id}`;
    }
    // 2c. FUNDS - the second track: investment funds, verified the same way.
    let fundsDone = 0;
    try {
      await ensureFunds(q);
      const ftodo = await q`SELECT id, name, country, category, site, grp FROM funds
        WHERE site_read_at IS NULL AND coalesce(track, 'private') = 'private'
        ORDER BY (grp ILIKE 'Morocco%') DESC, (grp ILIKE 'Gulf%') DESC, name LIMIT 5`;
      for (const f of ftodo) {
        if (Date.now() - started > 40000) break;
        await checkFund(q, f);
        fundsDone++;
      }
    } catch (e) {}
    const fcounts = await q`SELECT count(*)::int AS total,
        count(*) FILTER (WHERE track = 'private')::int AS priv,
        count(*) FILTER (WHERE track = 'sovereign')::int AS sovereign_n,
        count(*) FILTER (WHERE identity_ok)::int AS ok,
        count(*) FILTER (WHERE route = 'email')::int AS mail,
        count(*) FILTER (WHERE route = 'form')::int AS form,
        count(*) FILTER (WHERE route = 'phone')::int AS phone,
        count(*) FILTER (WHERE track = 'private' AND route IN ('email','form','phone'))::int AS priv_routed,
        count(*) FILTER (WHERE track = 'private' AND outreach_ok)::int AS priv_reason,
        count(*) FILTER (WHERE site_read_at IS NULL AND coalesce(track,'private') = 'private')::int AS todo
      FROM funds`;
    log('researcher', fundsDone + ' fund(s) read this run; ' + fcounts[0].ok + ' of ' + fcounts[0].total +
      ' identified on their own site, ' + fcounts[0].todo + ' still to read.', fundsDone);

    const addrVerified = await q`SELECT count(*)::int AS n FROM leads WHERE email_status = 'verified'`;
    const addrNone = await q`SELECT count(*)::int AS n FROM leads WHERE email_status = 'not published'`;
    const addrTodo = await q`SELECT count(*)::int AS n FROM leads WHERE coalesce(route, '') = ''`;
    log('forge', verified + ' address(es) verified this run, ' + unpublished + ' published none; ' +
      addrVerified[0].n + ' verified in total, ' + addrTodo[0].n + ' still to check.', verified);

    // 3. MERIDIAN - a draft for every lead that has none
    const bare = await q`SELECT l.* FROM leads l WHERE NOT EXISTS (SELECT 1 FROM drafts d WHERE d.lead_id = l.id)
      ORDER BY l.created_at DESC LIMIT 6`;
    let drafted = 0;
    for (const l of bare) {
      await q`INSERT INTO drafts (role_id, lead_id, kind, language, title, body, status)
        VALUES ('marketing', ${l.id}, 'letter', 'fr', ${'Lettre - ' + l.company}, ${letterFor(l)}, 'draft')`;
      drafted++;
    }
    // Letters go out from info@omega7th.com without waiting for him, but only to a verified official address.
    const readyToSend = await q`SELECT d.id AS draft_id, l.id AS lead_id, l.company, l.email
      FROM drafts d JOIN leads l ON l.id = d.lead_id
      WHERE d.status = 'draft' AND coalesce(l.email, '') <> '' AND l.email_status = 'verified'
        AND coalesce(l.outreach_hold, '') = ''
        AND NOT EXISTS (SELECT 1 FROM sent_letters s WHERE s.lead_id = l.id)`;
    for (const d of readyToSend) await q`UPDATE drafts SET status = 'queued' WHERE id = ${d.draft_id}`;
    const sentToday = await q`SELECT company, email, sent_at, message_id FROM sent_letters
      WHERE sent_at >= ${today + 'T00:00:00Z'} ORDER BY sent_at DESC`;
    log('meridian', drafted + ' letter(s) written; ' + readyToSend.length + ' queued for sending; ' +
      sentToday.length + ' sent from info@omega7th.com today.', drafted);

    // 4. LEDGER - check what is known, book nothing on its own
    const led = await q`SELECT count(*)::int AS n, coalesce(sum(abs(amount)),0)::numeric AS total FROM ledger WHERE status <> 'paid'`;
    const due = await q`SELECT count(*)::int AS n FROM ledger WHERE status <> 'paid' AND due_date IS NOT NULL AND due_date < ${today}`;
    log('ledger', led[0].n + ' ligne(s) ouverte(s), ' + Number(led[0].total).toFixed(0) + ' au total, ' + due[0].n + ' en retard. Rien est comptabilise sans ta validation.', led[0].n);

    // 5. ATLAS - the brief he reads first, in Darija
    const topFindings = await q`SELECT org, title FROM findings WHERE created_at >= ${today + 'T00:00:00Z'} AND coalesce(org,'') <> '' ORDER BY created_at DESC LIMIT 3`;
    const held = await q`SELECT count(*)::int AS n FROM drafts WHERE status NOT IN ('sent','approved')`;
    const ready = await q`SELECT l.company, l.stage, l.contact, l.source_url, l.notes,
        (SELECT count(*)::int FROM findings f WHERE lower(f.org) = lower(l.company)) AS finds
      FROM leads l WHERE EXISTS (SELECT 1 FROM drafts d WHERE d.lead_id = l.id AND d.status NOT IN ('sent','approved'))
        AND NOT EXISTS (SELECT 1 FROM sent_letters s3 WHERE s3.lead_id = l.id)`;
    const stageWeight = (st) => {
      const x = String(st || '').toLowerCase();
      if (/negocia|closing|sign/.test(x)) return 5;
      if (/proposal|offer|devis/.test(x)) return 4;
      if (/meeting|call|contact|rdv/.test(x)) return 3;
      if (/qualif/.test(x)) return 2;
      return 1;
    };
    const seenCo = new Set();
    const readyUnique = ready.filter((l) => {
      const k = String(l.company || '').trim().toLowerCase();
      if (seenCo.has(k)) return false;
      seenCo.add(k);
      return true;
    });
    const ranked = readyUnique.map((l) => ({
      company: l.company,
      score: stageWeight(l.stage) * 2 + (l.contact ? 4 : 0) + (l.source_url ? 3 : 0) +
        Math.min(Number(l.finds) || 0, 3) + (String(l.notes || '').length > 20 ? 1 : 0),
    })).sort((a, b) => b.score - a.score);
    const three = ranked.slice(0, 3).map((r) => r.company);
    const rest = Math.max(0, ranked.length - 3);

    const now = new Date();
    const dayName = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const lines = [];
    lines.push('D11 - brief, ' + dayName);
    lines.push('');
    lines.push('FOUND: ' + (newFindings && topFindings.length
      ? newFindings + ' new item(s): ' + topFindings.map((f) => f.org + ' — ' + String(f.title).slice(0, 60)).join(' | ')
      : 'no new counterparty this run.'));
    const srcLine = srcLog.map((l) => l.source + ' ' + l.found + (l.found === 0 && l.failures && l.failures.length ? ' (page refused)' : '')).join(' · ');
    lines.push('SOURCES: ' + srcLine + '.');
    lines.push('MOVED: ' + moved + ' file(s) moved forward, ' + newLeads + ' new file(s), ' + escalated + ' escalated.');
    lines.push('LATE: ' + (late.length ? late.slice(0, 5).map((l) => l.company + ' (' + isoDay(l.next_date) + ')').join(', ') : 'none.'));
    const heldCount = await q`SELECT count(*)::int AS n FROM leads WHERE coalesce(outreach_hold, '') <> ''`;
    if (heldCount[0].n) lines.push('HELD BY HIS DECISION: ' + heldCount[0].n + ' letter(s) written and not sent; the files and the wording stay on record.');
    lines.push('LETTERS: ' + (sentToday.length
      ? sentToday.length + ' sent from info@omega7th.com today (' + sentToday.slice(0, 3).map((s2) => s2.company).join(', ') + ')' + (sentToday.length > 3 ? ' and ' + (sentToday.length - 3) + ' more' : '')
      : 'none sent yet today') + (readyToSend.length ? '; ' + readyToSend.length + ' ready to send.' : '.'));
    const needs = [];
    if (due[0].n) needs.push(due[0].n + ' payment(s) or credit(s) to settle');
    const routes = await q`SELECT
        count(*) FILTER (WHERE route = 'email')::int AS email_n,
        count(*) FILTER (WHERE route = 'form')::int AS form_n,
        count(*) FILTER (WHERE route = 'phone')::int AS phone_n,
        count(*) FILTER (WHERE route = 'none')::int AS none_n,
        count(*) FILTER (WHERE form_status = 'submitted')::int AS form_sent
      FROM leads`;
    const formsToday = await q`SELECT count(*)::int AS n FROM leads WHERE form_status = 'submitted' AND form_at >= date_trunc('day', now())`;
    const repliedToday = await q`SELECT count(*)::int AS n FROM leads WHERE reply_status <> '' AND reply_at >= date_trunc('day', now())`;
    const contactedEmail = sentToday.length;
    const contactedForm = formsToday[0].n;
    const phoneOnly = routes[0].phone_n;
    const unreachable = routes[0].none_n;
    lines.push('FUNDS: ' + fcounts[0].priv + ' private funds and family offices tracked (' + fcounts[0].sovereign_n +
      ' sovereign kept as reference, not targets); ' + fcounts[0].priv_routed + ' have a published route and ' +
      fcounts[0].priv_reason + ' a specific reason to write; ' + fcounts[0].todo + ' private ones still to read.');
    lines.push('CONTACTED: ' + contactedEmail + ' by email today, ' + contactedForm + ' by form, ' + phoneOnly + ' with only a published number to call, ' + unreachable + ' unreachable.');
    lines.push('ADDRESSES: ' + addrVerified[0].n + ' publish a mailbox on their own site, with the URL and read date recorded; ' +
      routes[0].form_n + ' publish a contact form and no mailbox; ' + routes[0].phone_n + ' publish only a number; ' +
      addrTodo[0].n + ' still to check.');
    lines.push('NEEDS YOU: ' + (needs.length ? needs.join(', ') + '. Nothing else is open.' :
      'none. No identity check, no payment or credit, no contract or signature with a new party is open.'));
    const decision = readyToSend.length
      ? 'Atlas sends ' + readyToSend.slice(0, 3).map((r2) => r2.company).join(', ') + ' from info@omega7th.com today' +
        (readyToSend.length > 3 ? ' and ' + (readyToSend.length - 3) + ' more' : '') + '.'
      : (three.length
        ? 'Atlas works ' + three.slice(0, 3).join(', ') + ' up to a verified address before anything else leaves; nothing else goes out today.'
        : (late.length ? 'Atlas keeps ' + late[0].company + ' at the top until it moves.' : 'Atlas keeps the room running: research, qualify, draft, record.'));
    lines.push('DECISION OF THE DAY: ' + decision);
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
