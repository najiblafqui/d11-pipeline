import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { ensureFunds, checkFund } from '../../../lib/fundcheck';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  try {
    await ensureDb();
    const q = sql();
    await ensureFunds(q);
    const rows = await q`SELECT name, country, category, site, site_title, identity_ok, route, email, email_source_url,
        form_url, phone, phone_url, mandate, asset_class, geography, ticket, offer, note, site_read_at
      FROM funds ORDER BY identity_ok DESC, name`;
    const counts = await q`SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE identity_ok)::int AS identified,
        count(*) FILTER (WHERE route = 'email')::int AS by_email,
        count(*) FILTER (WHERE route = 'form')::int AS by_form,
        count(*) FILTER (WHERE route = 'phone')::int AS by_phone,
        count(*) FILTER (WHERE route IN ('none','unreachable'))::int AS none
      FROM funds`;
    return NextResponse.json({ counts: counts[0], funds: rows });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// Check up to n funds that have not been read yet: identity, then route, then mandate.
export async function POST(request) {
  try {
    await ensureDb();
    const q = sql();
    await ensureFunds(q);
    const key = new URL(request.url).searchParams.get('key') || '';
    const k = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!k.length || String(k[0].value) !== key) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const n = Math.min(Number(new URL(request.url).searchParams.get('n') || 5), 12);
    const recheck = new URL(request.url).searchParams.get('recheck');
    const todo = recheck
      ? await q`SELECT id, name, country, category, site FROM funds WHERE email ILIKE '%whistle%' OR email ILIKE '%compliance%' OR email ILIKE '%careers%' ORDER BY name LIMIT ${n}`
      : await q`SELECT id, name, country, category, site FROM funds WHERE site_read_at IS NULL ORDER BY name LIMIT ${n}`;
    const results = [];
    for (const f of todo) {
      const r = await checkFund(q, f);
      results.push({ name: f.name, identity: r.identity_ok, route: r.route, note: r.note });
    }
    return NextResponse.json({ checked: results.length, results });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
