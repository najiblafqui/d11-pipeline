import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    const module = new URL(request.url).searchParams.get('module');
    if (module) {
      const rows = await q`SELECT id, module, external_id, title, subtitle, status, data, created_at
        FROM cc_records WHERE module = ${module} ORDER BY title LIMIT 500`;
      return NextResponse.json({ module, count: rows.length, records: rows });
    }
    const counts = await q`SELECT module, count(*)::int AS n FROM cc_records GROUP BY module ORDER BY module`;
    return NextResponse.json({ counts });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// Small, deliberate edits from the UI: status on a record, and for employees the engine fields.
export async function POST(request) {
  try {
    await ensureDb();
    const q = sql();
    const b = await request.json();
    const id = String(b.id || '');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    if (b.status !== undefined) {
      const rows = await q`UPDATE cc_records
        SET status = ${String(b.status)}, data = jsonb_set(data, '{status}', ${JSON.stringify(String(b.status))}::jsonb)
        WHERE id = ${id} RETURNING id, module, title, status`;
      if (!rows.length) return NextResponse.json({ error: 'not found' }, { status: 404 });
      return NextResponse.json({ record: rows[0] });
    }

    if (b.engine) {
      const engine = String(b.engine);
      const rows = await q`UPDATE cc_records
        SET data = jsonb_set(jsonb_set(data, '{runtime_provider}', ${JSON.stringify(engine)}::jsonb), '{status}', '"active"'::jsonb),
            status = 'active'
        WHERE id = ${id} RETURNING id, title, status`;
      if (!rows.length) return NextResponse.json({ error: 'not found' }, { status: 404 });
      return NextResponse.json({ record: rows[0] });
    }

    return NextResponse.json({ error: 'nothing to update' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
