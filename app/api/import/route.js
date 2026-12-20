import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// Import batches of rows read from the old Lovable platform into cc_records.
// Guarded by the same key as the cron. Full row kept in data jsonb, nothing dropped.
export async function POST(request) {
  try {
    await ensureDb();
    const q = sql();
    const body = await request.json();
    const key = String(body.key || '');
    const rows = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!rows.length || !key || rows[0].value !== key) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: CORS });
    }
    const module = String(body.module || '').trim();
    if (!module) return NextResponse.json({ error: 'module required' }, { status: 400 });
    const items = Array.isArray(body.rows) ? body.rows : [];
    let stored = 0;
    for (const r of items) {
      const ext = String(r.external_id || r.id || '').slice(0, 120);
      if (!ext) continue;
      await q`INSERT INTO cc_records (module, external_id, title, subtitle, status, data)
        VALUES (${module}, ${ext}, ${String(r.title || '').slice(0, 300)}, ${String(r.subtitle || '').slice(0, 400)},
                ${String(r.status || '').slice(0, 80)}, ${JSON.stringify(r.data || r)}::jsonb)
        ON CONFLICT (module, external_id) DO UPDATE SET
          title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, status = EXCLUDED.status, data = EXCLUDED.data`;
      stored += 1;
    }
    const total = await q`SELECT count(*)::int AS n FROM cc_records WHERE module = ${module}`;
    return NextResponse.json({ ok: true, module, received: items.length, stored, total: total[0].n }, { headers: CORS });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500, headers: CORS });
  }
}
