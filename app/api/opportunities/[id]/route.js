import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../../lib/db';
import { validate } from '../../../../lib/schema';
import { toBoard, boardPayload } from '../../../../lib/opportunities';

export const dynamic = 'force-dynamic';

export async function PATCH(request, ctx) {
  try {
    await ensureDb();
    const { id } = await ctx.params;
    const b = await request.json();
    const before = await sql()`SELECT id, title, subtitle, status, data FROM cc_records
      WHERE id = ${id} AND module = 'opportunities'`;
    if (before.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const payload = boardPayload(b);
    const keep = {
      status: before[0].status,
      title: before[0].title,
      subtitle: before[0].subtitle,
      ...Object.fromEntries(Object.entries(before[0].data || {})),
    };
    const { values, data, errors } = validate('opportunities', payload, keep);
    if (errors) return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });

    // Keep every field the record already carried; the form only governs the fields it shows.
    const merged = { ...(before[0].data || {}), ...data };
    const rows = await sql()`
      UPDATE cc_records SET title = ${values.title}, subtitle = ${values.subtitle || ''},
        status = ${values.status || before[0].status}, data = ${JSON.stringify(merged)}::jsonb
      WHERE id = ${id}
      RETURNING id, title, subtitle, status, data, created_at`;
    await sql()`
      INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
      VALUES (${id}, 'opportunities', 'edited', ${JSON.stringify(before[0])}::jsonb,
              ${JSON.stringify(rows[0])}::jsonb, ${Object.keys(data)}, 'Najib')`;
    return NextResponse.json({ opportunity: toBoard(rows[0]) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, ctx) {
  try {
    await ensureDb();
    const { id } = await ctx.params;
    const before = await sql()`SELECT id, title, subtitle, status, data FROM cc_records
      WHERE id = ${id} AND module = 'opportunities'`;
    if (before.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    await sql()`DELETE FROM cc_records WHERE id = ${id}`;
    await sql()`
      INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
      VALUES (${id}, 'opportunities', 'deleted', ${JSON.stringify(before[0])}::jsonb, null, '{}', 'Najib')`;
    return NextResponse.json({ deleted: 1 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
