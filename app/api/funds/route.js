import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { ensureFunds, checkFund, reasonFor } from '../../../lib/fundcheck';
import { formatPhone } from '../../../lib/phone';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  try {
    await ensureDb();
    const q = sql();
    await ensureFunds(q);
    const rows = await q`SELECT name, country, category, site, site_title, identity_ok, route, email, email_source_url,
        form_url, phone, phone_url, mandate, asset_class, geography, ticket, offer, note, site_read_at,
        outreach_ok, reason, track, grp, decisive, rank_score, status_note
      FROM funds ORDER BY (track = 'private') DESC, rank_score DESC, name`;
    const counts = await q`SELECT
        count(*)::int AS total,
        count(*) FILTER (WHERE track = 'private')::int AS private_n,
        count(*) FILTER (WHERE track = 'sovereign')::int AS sovereign_n,
        count(*) FILTER (WHERE identity_ok)::int AS identified,
        count(*) FILTER (WHERE route = 'email')::int AS by_email,
        count(*) FILTER (WHERE route = 'form')::int AS by_form,
        count(*) FILTER (WHERE route = 'phone')::int AS by_phone,
        count(*) FILTER (WHERE track = 'private' AND route IN ('email','form','phone'))::int AS private_routed,
        count(*) FILTER (WHERE track = 'private' AND outreach_ok)::int AS private_reason,
        count(*) FILTER (WHERE route IN ('none','unreachable'))::int AS none
      FROM funds`;
    return NextResponse.json({ counts: counts[0], funds: rows.map((r) => ({ ...r, phone: formatPhone(r.phone || '') })) });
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
    if (new URL(request.url).searchParams.get('recompute')) {
      const all = await q`SELECT id, geography, asset_class FROM funds`;
      let ok = 0;
      for (const f of all) {
        const rr = await reasonFor(q, f);
        if (rr.ok) ok++;
        await q`UPDATE funds SET outreach_ok = ${rr.ok}, reason = ${rr.reason} WHERE id = ${f.id}`;
      }
      return NextResponse.json({ recomputed: all.length, withReason: ok });
    }
    const recheck = new URL(request.url).searchParams.get('recheck');
    const todo = recheck
      ? await q`SELECT id, name, country, category, site FROM funds WHERE email ILIKE '%whistle%' OR email ILIKE '%compliance%' OR email ILIKE '%careers%' ORDER BY name LIMIT ${n}`
      : await q`SELECT id, name, country, category, site, grp FROM funds
          WHERE site_read_at IS NULL AND coalesce(track,'private') = 'private'
          ORDER BY (grp ILIKE 'Morocco%') DESC, (grp ILIKE 'Gulf%') DESC, name LIMIT ${n}`;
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
