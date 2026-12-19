import { NextResponse } from 'next/server';
import { sql, ensureDb, toApi } from '../../../../lib/db';

export const dynamic = 'force-dynamic';

export async function PATCH(request, ctx) {
  try {
    await ensureDb();
    const { id } = await ctx.params;
    const b = await request.json();
    if (!b.company || !String(b.company).trim()) {
      return NextResponse.json({ error: 'Company is required.' }, { status: 400 });
    }
    const rows = await sql()`
      UPDATE opportunities SET
        company = ${String(b.company).trim()},
        contact = ${b.contact || ''},
        email = ${b.email || ''},
        phone = ${b.phone || ''},
        brand = ${b.brand || 'D11'},
        stage = ${b.stage || 'Discovery'},
        value = ${Number(b.value) || 0},
        source = ${b.source || ''},
        next_action = ${b.nextAction || ''},
        next_date = ${b.nextDate || null},
        notes = ${b.notes || ''},
        is_sample = false,
        updated_at = now()
      WHERE id = ${id}
      RETURNING *`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ opportunity: toApi(rows[0]) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, ctx) {
  try {
    await ensureDb();
    const { id } = await ctx.params;
    const rows = await sql()`DELETE FROM opportunities WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ deleted: 1 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
