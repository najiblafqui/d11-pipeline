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
