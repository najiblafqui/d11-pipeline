import { extractEmails, extractForm, extractPhones, pickAddress, registrable } from './address';
import { FUND_SOURCES, offerFor } from './funds';
import { formatPhone } from './phone';

// Read on their own page and set aside: the file stays, the target does not.
const NOT_A_TARGET = {
  'Daba Finance': 'not a target — a retail investing app for African stocks and bonds, not a property investor',
};

const UA = 'D11-Pipeline-Research/1.0 (+https://d11-pipeline.vercel.app; info@omega7th.com)';

export async function ensureFunds(q) {
  await q`CREATE TABLE IF NOT EXISTS funds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text UNIQUE NOT NULL,
    country text DEFAULT '', category text DEFAULT '',
    site text DEFAULT '', site_title text DEFAULT '', site_evidence text DEFAULT '', site_read_at timestamptz,
    identity_ok boolean NOT NULL DEFAULT false,
    route text DEFAULT '', email text DEFAULT '', email_source_url text DEFAULT '', email_read_at timestamptz,
    form_url text DEFAULT '', form_action text DEFAULT '', phone text DEFAULT '', phone_url text DEFAULT '',
    mandate text DEFAULT '', asset_class text DEFAULT '', geography text DEFAULT '', ticket text DEFAULT '',
    offer text DEFAULT '', note text DEFAULT '',
    outreach_ok boolean NOT NULL DEFAULT false, reason text DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS outreach_ok boolean NOT NULL DEFAULT false`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS reason text DEFAULT ''`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS track text DEFAULT 'private'`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS grp text DEFAULT ''`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS decisive boolean NOT NULL DEFAULT false`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS rank_score int NOT NULL DEFAULT 0`;
  await q`ALTER TABLE funds ADD COLUMN IF NOT EXISTS status_note text DEFAULT ''`;
  for (const f of FUND_SOURCES) {
    await q`INSERT INTO funds (name, country, category, site, offer, track, grp, status_note)
      VALUES (${f.name}, ${f.country}, ${f.category}, ${f.site}, ${offerFor(f.category)},
              ${f.track || 'private'}, ${f.group || ''},
              ${f.track === 'sovereign' ? 'not a target — sovereign, no route in for us' : ''})
      ON CONFLICT (name) DO UPDATE SET track = ${f.track || 'private'}, grp = ${f.group || ''},
        status_note = ${f.track === 'sovereign' ? 'not a target — sovereign, no route in for us' : ''}`;
  }
  for (const [nm, why] of Object.entries(NOT_A_TARGET)) {
    await q`UPDATE funds SET status_note = ${why}, outreach_ok = false, rank_score = 0 WHERE name = ${nm}`;
  }

}

function textOf(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function metaOf(html) {
  const m = String(html || '').match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || String(html || '').match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

async function page(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(12000), cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.text();
}

// The identity test: the fund's own page must name it, and name its country or its mandate.
export function identityEvidence(html, fund) {
  const t = textOf(html).toLowerCase();
  const words = String(fund.name).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((w) => w.length > 3 && !['investment', 'company', 'capital', 'group', 'fund', 'authority', 'partners'].includes(w));
  const named = words.length ? words.every((w) => t.includes(w)) : t.includes(String(fund.name).toLowerCase());
  const country = String(fund.country || '').toLowerCase().split(/[\s/]+/).filter((w) => w.length > 2);
  const countryHit = country.some((c) => t.includes(c));
  const meta = metaOf(html);
  return { named, countryHit, meta };
}

export function readMandate(html) {
  const t = textOf(html);
  const meta = metaOf(html);
  const low = t.toLowerCase();
  const asset = [];
  if (/real estate|immobilier|property/.test(low)) asset.push('real estate');
  if (/infrastructure/.test(low)) asset.push('infrastructure');
  if (/hospitality|hotel/.test(low)) asset.push('hospitality');
  if (/private equity/.test(low)) asset.push('private equity');
  if (/venture|startup/.test(low)) asset.push('venture');
  if (/logistics|industrial/.test(low)) asset.push('logistics');
  const geo = [];
  for (const g of ['morocco', 'maroc', 'africa', 'afrique', 'mena', 'middle east', 'gcc', 'europe']) {
    if (low.includes(g)) geo.push(g);
  }
  const ticket = (t.match(/(?:US\$|\$|EUR|€|MAD|AED|SAR)\s?\d[\d.,]*\s?(?:million|billion|mn|bn|m\b|bn\b)/i) || [])[0] || '';
  return {
    mandate: (meta || t.slice(0, 400)).slice(0, 600),
    asset_class: asset.join(', '),
    geography: [...new Set(geo)].join(', '),
    ticket,
  };
}

// A fund is not written to on a generic letter. There must be a specific, sourced reason:
// a stated geography and asset class that line up with counterparties we actually hold.
export async function reasonFor(q, fund) {
  if (fund.name && NOT_A_TARGET[fund.name]) return { ok: false, reason: '' };
  const held = await q`SELECT count(*)::int AS n FROM leads WHERE coalesce(route, '') IN ('email','form','phone')`;
  const geo = String(fund.geography || '').toLowerCase();
  const asset = String(fund.asset_class || '').toLowerCase();
  const inMarket = /morocco|maroc|africa|afrique/.test(geo);
  const inAsset = /real estate|hospitality|infrastructure/.test(asset);
  if (!inMarket || !inAsset || !held[0].n) return { ok: false, reason: '' };
  const cls = /hospitality/.test(asset) ? 'hospitality' : /infrastructure/.test(asset) ? 'infrastructure' : 'real estate';
  return {
    ok: true,
    reason: 'Its own page puts it in ' + fund.geography + ' and in ' + cls + '. We hold ' + held[0].n +
      ' Moroccan counterparties with a published route. Whether that matches this fund is a judgement for the letter, not asserted here.',
  };
}

export async function checkFund(q, fund) {
  const readAt = new Date().toISOString();
  const out = { route: 'none', note: '', site_title: '', site_evidence: '', identity_ok: false };
  let html = '';
  try {
    html = await page(fund.site);
  } catch (e) {
    await q`UPDATE funds SET route = 'unreachable', note = ${'site refused the read: ' + e.message}, site_read_at = now(), updated_at = now() WHERE id = ${fund.id}`;
    return { ...out, route: 'unreachable', note: 'site refused: ' + e.message };
  }
  const id = identityEvidence(html, fund);
  out.site_title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].replace(/\s+/g, ' ').trim().slice(0, 160);
  out.identity_ok = id.named && (id.countryHit || id.meta.length > 20);
  out.site_evidence = (id.meta || textOf(html).slice(0, 240)).slice(0, 400);
  const m = readMandate(html);
  // Route, read quickly: the site itself, then the usual contact pages. Four reads, not fifteen.
  let email = '', emailUrl = '', emailTitle = '', form = null, phone = null;
  const seen = [{ html, url: fund.site }];
  for (const p of ['/contact', '/contact-us', '/contactez-nous', '/en/contact']) {
    if (email) break;
    try {
      const h = await page(new URL(p, fund.site).href);
      seen.push({ html: h, url: new URL(p, fund.site).href });
    } catch (e) {}
  }
  const NOT_BUSINESS = ['whistle', 'whistleblow', 'ethics', 'compliance', 'careers', 'jobs', 'recruit', 'rh@', 'privacy', 'dpo', 'gdpr', 'webmaster'];
  for (const s2 of seen) {
    if (!email) {
      const e = pickAddress(extractEmails(s2.html), new URL(fund.site).host);
      if (e) { email = e; emailUrl = s2.url; emailTitle = out.site_title; }
    }
    if (!form) { const f2 = extractForm(s2.html, s2.url); if (f2) form = f2; }
    if (!phone) { const ph = extractPhones(s2.html); if (ph.length) phone = { number: ph[0], url: s2.url }; }
  }
  let note2 = '';
  if (email && NOT_BUSINESS.some((b) => email.toLowerCase().includes(b))) {
    // A compliance or whistleblowing mailbox is not a way to propose business.
    note2 = 'only a compliance or whistleblowing mailbox is published (' + email + '), not a business route';
    email = '';
    emailUrl = '';
  }
  const route = email ? 'email' : form ? 'form' : phone ? 'phone' : 'none';
  out.route = route;
  await q`UPDATE funds SET
      site_title = ${out.site_title}, site_evidence = ${out.site_evidence}, site_read_at = now(),
      identity_ok = ${out.identity_ok},
      route = ${route},
      email = ${email},
      email_source_url = ${emailUrl},
      email_read_at = ${email ? new Date() : null},
      form_url = ${form ? form.url : ''},
      form_action = ${form ? form.action : ''},
      phone = ${phone ? formatPhone(phone.number) : ''},
      phone_url = ${phone ? phone.url : ''},
      mandate = ${m.mandate}, asset_class = ${m.asset_class}, geography = ${m.geography}, ticket = ${m.ticket},
      note = ${note2 || (out.identity_ok ? '' : 'its own page does not name it clearly enough to accept the identity')},
      updated_at = now()
    WHERE id = ${fund.id}`;
  // How decisive: a family office or a private fund that speaks for its own money, rather than a committee.
  const lowText = textOf(html).toLowerCase();
  const decisive = /family office|family-owned|family owned|our family|principal|founder|partners/.test(lowText);
  const rr = await reasonFor(q, { name: fund.name, geography: m.geography, asset_class: m.asset_class });
  const groupBonus = /morocco/.test(String(fund.grp || '').toLowerCase()) ? 2 : /gulf/.test(String(fund.grp || '').toLowerCase()) ? 1 : 0;
  const score = (route !== 'none' && route !== 'unreachable' ? 3 : 0) + (decisive ? 2 : 0) + (out.identity_ok ? 1 : 0) + groupBonus;
  await q`UPDATE funds SET outreach_ok = ${rr.ok}, reason = ${rr.reason}, decisive = ${decisive}, rank_score = ${score} WHERE id = ${fund.id}`;
  return out;
}
