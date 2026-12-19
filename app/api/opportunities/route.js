import { NextResponse } from 'next/server';
import { sql, ensureDb, toApi } from '../../../lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureDb();
    const rows = await sql()`SELECT * FROM opportunities ORDER BY created_at DESC`;
    return NextResponse.json({ opportunities: rows.map(toApi) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureDb();
    const b = await request.json();
    if (!b.company || !String(b.company).trim()) {
      return NextResponse.json({ error: 'Company is required.' }, { status: 400 });
    }
    const rows = await sql()`
      INSERT INTO opportunities (company, contact, email, phone, brand, stage, value, source, next_action, next_date, notes, is_sample)
      VALUES (${String(b.company).trim()}, ${b.contact || ''}, ${b.email || ''}, ${b.phone || ''},
              ${b.brand || 'D11'}, ${b.stage || 'Discovery'}, ${Number(b.value) || 0},
              ${b.source || ''}, ${b.nextAction || ''}, ${b.nextDate || null}, ${b.notes || ''}, false)
      RETURNING *`;
    return NextResponse.json({ opportunity: toApi(rows[0]) }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await ensureDb();
    const url = new URL(request.url);
    if (url.searchParams.get('sample') === '1') {
      const rows = await sql()`DELETE FROM opportunities WHERE is_sample = true RETURNING id`;
      return NextResponse.json({ deleted: rows.length });
    }
    return NextResponse.json({ error: 'Nothing to delete.' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
