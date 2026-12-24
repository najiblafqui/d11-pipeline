import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { validate } from '../../../lib/schema';

export const dynamic = 'force-dynamic';

import { toBoard, boardPayload } from '../../../lib/opportunities';

export async function GET() {
  try {
    await ensureDb();
    const rows = await sql()`
      SELECT id, title, subtitle, status, data, created_at FROM cc_records
      WHERE module = 'opportunities' ORDER BY title`;
    return NextResponse.json({ opportunities: rows.map(toBoard) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureDb();
    const b = await request.json();
    const { values, data, errors } = validate('opportunities', boardPayload(b));
    if (errors) return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });
    const rows = await sql()`
      INSERT INTO cc_records (module, external_id, title, subtitle, status, data)
      VALUES ('opportunities', ${'opp-' + Date.now()}, ${values.title}, ${values.subtitle || ''},
              ${values.status || 'discovery'}, ${JSON.stringify(data)}::jsonb)
      RETURNING id, title, subtitle, status, data, created_at`;
    await sql()`
      INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
      VALUES (${rows[0].id}, 'opportunities', 'created', null, ${JSON.stringify(rows[0])}::jsonb,
              ${Object.keys(data)}, 'Najib')`;
    return NextResponse.json({ opportunity: toBoard(rows[0]) }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// Clear out the demo rows that shipped with the prototype, and stop them ever coming back.
export async function DELETE(request) {
  try {
    await ensureDb();
    const url = new URL(request.url);
    if (url.searchParams.get('sample') === '1') {
      const rows = await sql()`DELETE FROM opportunities WHERE is_sample = true RETURNING id`;
      await sql()`INSERT INTO app_meta (key, value) VALUES ('seeded', 'cleaned')
                 ON CONFLICT (key) DO UPDATE SET value = 'cleaned'`;
      return NextResponse.json({ deleted: rows.length });
    }
    return NextResponse.json({ error: 'Nothing to delete.' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
