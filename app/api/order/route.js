import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { collect, SEED_TARGETS } from '../../../lib/research';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const STOP = new Set(('the a an and or of for to in on at with from by is are be do does did what who which how many much ' +
  'me my our we us you your please can could would should will shall find search look research check tell show give ' +
  'les le la des de du un une et ou pour dans sur avec par est sont que qui quoi combien cherche recherche trouve ecris ' +
  'ecrire lettre lettres write draft letter letters today now currently').split(/\s+/));

const PLACES = ['marrakech', 'casablanca', 'rabat', 'tanger', 'tangier', 'agadir', 'fes', 'meknes', 'oujda', 'kenitra',
  'safi', 'essaouira', 'dakhla', 'laayoune', 'el jadida', 'beni mellal', 'sale', 'dubai', 'abu dhabi', 'riyadh',
  'doha', 'jeddah', 'morocco', 'maroc'];

const VAGUE = new Set(['more', 'plus', 'encore', 'again', 'other', 'others', 'autre', 'autres', 'same', 'meme',
  'everything', 'all', 'tout', 'tous', 'next', 'then', 'now', 'please', 'help', 'go', 'do', 'it', 'this', 'that']);

function words(text) {
  return String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter(Boolean);
}

function intentOf(text) {
  const t = String(text || '').toLowerCase();
  if (/(how many|combien|count|number of|status|who has|who hasn|qui n|qui a|where do we stand|pipeline)/.test(t)) return 'status';
  if (/(letter|draft|write|lettre|ecris|ecrire|courrier|offer|offre)/.test(t)) return 'letter';
  if (/(brief|briefing|rapport du jour|daily)/.test(t)) return 'brief';
  if (/(search|find|look for|research|cherche|recherche|trouve|scan|watch|monitor)/.test(t)) return 'research';
  return 'unknown';
}

function researchParams(text) {
  const ws = words(text);
  const lower = String(text).toLowerCase();
  const place = PLACES.find((p) => lower.includes(p)) || '';
  const content = ws.filter((w) => w.length > 3 && !STOP.has(w) && !PLACES.includes(w));
  const keywords = [...new Set([place, ...content])].filter(Boolean).slice(0, 6);
  const feeds = SEED_TARGETS.flatMap((t) => t.params.feeds);
  return { params: { feeds, keywords, max: 15, maxAgeDays: 45 }, place, keywords };
}

async function ensureOrders(q) {
  await q`CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id text NOT NULL,
    text text NOT NULL,
    intent text NOT NULL,
    status text NOT NULL DEFAULT 'running',
    result text DEFAULT '',
    detail jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
  )`;
}

async function runResearch(q, text) {
  const { params, keywords, place } = researchParams(text);
  const substance = keywords.filter((k) => !VAGUE.has(k) && !PLACES.includes(k));
  if (!keywords.length || !substance.length) {
    return {
      ok: false,
      result: 'Sage needs a subject to search. Say what to look for and where, for example: search for hotel developers in Casablanca.',
      sheet: { big: '0', line: 'order refused: no subject to search' },
    };
  }
  let { items, log, scanned } = await collect(params);
  let widened = false;
  if (!items.length && place) {
    const bare = keywords.filter((k) => k !== place);
    if (bare.length) {
      const second = await collect({ ...params, keywords: bare });
      items = second.items;
      log = second.log;
      scanned = second.scanned;
      widened = true;
    }
  }
  let stored = 0;
  for (const it of items) {
    const rows = await q`INSERT INTO findings (role_id, title, org, country, sector, summary, source_url, source_name, published_at, confidence)
      VALUES ('researcher', ${it.title}, ${it.org || ''}, ${it.country || place || ''}, ${it.sector || ''},
              ${(it.summary || '').slice(0, 900)}, ${it.url}, ${it.source_name || ''}, ${it.published || null}, 'headline')
      ON CONFLICT (source_url) DO NOTHING RETURNING id`;
    stored += rows.length;
  }
  const okFeeds = log.filter((l) => l.ok).length;
  const note = widened ? ' No source mentioned ' + place + ', so I searched ' + keywords.filter((k) => k !== place).join(', ') + ' alone. ' : ' ';
  return {
    ok: true,
    result: 'Searched ' + keywords.join(', ') + '.' + note + 'Read ' + scanned + ' items from ' + okFeeds + ' source(s); stored ' + stored + ' new finding(s) with their source links.' +
      (stored === 0 ? ' Nothing new was stored, so the desk keeps what it already had.' : ''),
    sheet: { big: String(stored), line: stored + ' new finding(s) on ' + keywords.join(' / ') + (widened ? ' (city not mentioned)' : '') },
    detail: { keywords, scanned, stored, widened },
  };
}

async function runStatus(q) {
  const [leads, drafts, findings, ledger, hr] = await Promise.all([
    q`SELECT company, stage, next_action, next_date FROM leads ORDER BY (next_date IS NULL), next_date`,
    q`SELECT count(*)::int AS n FROM drafts WHERE status NOT IN ('sent','approved')`,
    q`SELECT count(*)::int AS n FROM findings WHERE status = 'new'`,
    q`SELECT coalesce(sum(abs(amount)),0)::numeric AS total, count(*)::int AS n FROM ledger WHERE status <> 'paid'`,
    q`SELECT count(*)::int AS n FROM hr_needs WHERE status <> 'filled'`,
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const late = leads.filter((l) => l.next_date && String(l.next_date).slice(0, 10) < today);
  const noNext = leads.filter((l) => !l.next_action || !l.next_date);
  return {
    ok: true,
    result: leads.length + ' lead(s). ' + late.length + ' past their date' +
      (late.length ? ' (' + late.slice(0, 3).map((l) => l.company).join(', ') + ')' : '') +
      ', ' + noNext.length + ' with no next step. ' + drafts[0].n + ' draft(s) waiting for you, ' +
      findings[0].n + ' new finding(s), ' + hr[0].n + ' hiring gap(s), ' + ledger[0].n +
      ' unsettled ledger entries totalling ' + Number(ledger[0].total).toFixed(0) + '.',
    sheet: { big: String(leads.length), line: leads.length + ' leads, ' + late.length + ' past their date, ' + drafts[0].n + ' drafts waiting' },
    detail: { late: late.length, noNext: noNext.length },
  };
}

async function runBrief(q) {
  const [leads, findings, tasks, drafts] = await Promise.all([
    q`SELECT company, next_action, next_date FROM leads ORDER BY (next_date IS NULL), next_date LIMIT 100`,
    q`SELECT count(*)::int AS n FROM findings WHERE status = 'new'`,
    q`SELECT count(*)::int AS n FROM tasks WHERE status IN ('queued','running')`,
    q`SELECT count(*)::int AS n FROM drafts WHERE status NOT IN ('sent','approved')`,
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const late = leads.filter((l) => l.next_date && String(l.next_date).slice(0, 10) < today);
  const body = ['D11 brief ' + today, '',
    'Pipeline: ' + leads.length + ' lead(s), ' + late.length + ' late, ' + drafts[0].n + ' draft(s) waiting.',
    'Research: ' + findings[0].n + ' new finding(s). Work queue: ' + tasks[0].n + ' task(s).',
    ...late.slice(0, 5).map((l) => '  LATE ' + l.company + ' - ' + (l.next_action || 'no action set')),
  ].join('\n');
  await q`INSERT INTO briefs (body) VALUES (${body})`;
  return { ok: true, result: 'Brief written from the records: ' + leads.length + ' leads, ' + late.length + ' late, ' + findings[0].n + ' new findings.', sheet: { big: late.length ? late.length + ' late' : 'clear', line: 'brief of ' + today + ' written to the record' }, detail: {} };
}

async function runLetter(q, text) {
  const rows = await q`SELECT * FROM leads ORDER BY created_at DESC LIMIT 200`;
  const t = String(text).toLowerCase();
  const lead = rows.find((l) => t.includes(String(l.company || '').toLowerCase().slice(0, 6))) ||
    rows.find((l) => String(l.company || '').toLowerCase().split(/\s+/).some((w) => w.length > 3 && t.includes(w)));
  if (!lead) {
    return { ok: false, result: 'Meridian has no counterparty by that name in the pipeline. Name one that is already a lead, or run a research order first.', sheet: { big: '0', line: 'no counterparty matched in the pipeline' } };
  }
  const body = ['Bonjour,', '',
    'D11 Group travaille entre le Maroc et le Golfe : nous mettons en relation des programmes immobiliers marocains avec des acheteurs et des investisseurs de la region. Nous ne sommes ni promoteur ni intermediaire financier.',
    '', 'Nous avons suivi ' + lead.company + (lead.source_url ? ' (source : ' + lead.source_url + ')' : '') + '.',
    '', 'Si un canal d acheteurs qualifies vous est utile, nous pouvons vous presenter en quinze minutes notre maniere de travailler. Nous ne demandons rien avant qu un dossier vous interesse.',
    '', 'Bien cordialement,', 'Najib Lafqui', 'Fondateur, D11 Group', 'info@omega7th.com', 'WhatsApp +447535998963'].join('\n');
  const ins = await q`INSERT INTO drafts (role_id, lead_id, kind, language, title, body, status)
    VALUES ('marketing', ${lead.id}, 'letter', 'fr', ${'Lettre - ' + lead.company}, ${body}, 'draft') RETURNING id`;
  return {
    ok: true,
    result: 'Letter for ' + lead.company + ' drafted and stored. It is not sent: sending goes from info@omega7th.com and needs your approval first.',
    sheet: { big: '1 draft', line: 'letter for ' + lead.company + ' waiting for your approval' },
    held: 'Needs your approval to send from info@omega7th.com',
    detail: { draftId: ins[0].id, company: lead.company },
  };
}

export async function POST(request) {
  const started = Date.now();
  try {
    await ensureDb();
    const q = sql();
    await ensureOrders(q);
    const b = await request.json();
    const text = String(b.text || '').trim();
    if (!text) return NextResponse.json({ error: 'An order is required' }, { status: 400 });

    const intent = intentOf(text);
    const roleOf = { research: 'sage', status: 'forge', brief: 'atlas', letter: 'meridian', unknown: 'atlas' };
    const roleId = roleOf[intent];
    const rows = await q`INSERT INTO orders (role_id, text, intent, status) VALUES (${roleId}, ${text}, ${intent}, 'running') RETURNING id`;
    const orderId = rows[0].id;

    let out;
    if (intent === 'research') out = await runResearch(q, text);
    else if (intent === 'status') out = await runStatus(q);
    else if (intent === 'brief') out = await runBrief(q);
    else if (intent === 'letter') out = await runLetter(q, text);
    else out = { ok: false, result: 'Atlas did not understand "' + text + '". Try: search for hotel developers in Casablanca / how many leads do we have / write the letter for CGI.', sheet: { big: '0', line: 'order not understood' } };

    const status = out.ok ? 'done' : 'refused';
    await q`UPDATE orders SET status = ${status}, result = ${out.result}, detail = ${JSON.stringify(out.detail || {})}::jsonb, finished_at = now() WHERE id = ${orderId}`;
    return NextResponse.json({ id: orderId, intent, roleId, ok: out.ok, result: out.result, sheet: out.sheet || null, held: out.held || null, ms: Date.now() - started });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function GET() {
  try {
    await ensureDb();
    const q = sql();
    await ensureOrders(q);
    const rows = await q`SELECT id, role_id, text, intent, status, result, created_at, finished_at FROM orders ORDER BY created_at DESC LIMIT 24`;
    return NextResponse.json({
      orders: rows.map((r) => ({ id: r.id, roleId: r.role_id, text: r.text, intent: r.intent, status: r.status, result: r.result, createdAt: r.created_at, finishedAt: r.finished_at })),
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
