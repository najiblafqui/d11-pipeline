import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function toApi(r) {
  return {
    id: r.id,
    companyId: r.company_id,
    company: r.company_title || r.company_name || '',
    companyName: r.company_name || '',
    name: r.name,
    roleTitle: r.role_title || '',
    email: r.email || '',
    phone: r.phone || '',
    country: r.country || '',
    status: r.status || '',
    notes: r.notes || '',
    sourceUrl: r.source_url || '',
    createdAt: r.created_at,
  };
}

export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    const url = new URL(request.url);

    if (url.searchParams.get('counts') === '1') {
      const rows = await q`SELECT company_id, count(*)::int AS n FROM contacts
        WHERE company_id IS NOT NULL GROUP BY company_id`;
      return NextResponse.json({ counts: rows });
    }

    const company = url.searchParams.get('company');
    const rows = company
      ? await q`SELECT c.*, cc.title AS company_title FROM contacts c
                LEFT JOIN cc_records cc ON cc.id = c.company_id
                WHERE c.company_id = ${company} ORDER BY c.name`
      : await q`SELECT c.*, cc.title AS company_title FROM contacts c
                LEFT JOIN cc_records cc ON cc.id = c.company_id
                ORDER BY c.name LIMIT 500`;
    return NextResponse.json({ count: rows.length, contacts: rows.map(toApi) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureDb();
    const b = await request.json();
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim();
    const errors = {};
    if (!name) errors.name = 'Name is required';
    else if (name.length > 140) errors.name = 'Name is longer than 140 characters';
    if (email && !EMAIL.test(email)) errors.email = 'Not a valid email address';
    if (Object.keys(errors).length) {
      return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });
    }

    let companyId = b.company_id ? String(b.company_id) : null;
    let companyName = String(b.company_name || '').trim();
    if (companyId) {
      const co = await sql()`SELECT id, title FROM cc_records WHERE id = ${companyId}`;
      if (co.length === 0) return NextResponse.json({ error: 'Company not found' }, { status: 404 });
      companyName = co[0].title || companyName;
    }

    const rows = await sql()`
      INSERT INTO contacts (company_id, company_name, name, role_title, email, phone, country, status, notes, source_url)
      VALUES (${companyId}, ${companyName}, ${name}, ${String(b.role_title || '').trim()}, ${email},
              ${String(b.phone || '').trim()}, ${String(b.country || '').trim()},
              ${String(b.status || 'active').trim()}, ${String(b.notes || '').trim()},
              ${String(b.source_url || '').trim()})
      RETURNING *`;
    return NextResponse.json({ contact: toApi(rows[0]) }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    await ensureDb();
    const b = await request.json();
    const id = String(b.id || '');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const before = await sql()`SELECT * FROM contacts WHERE id = ${id}`;
    if (before.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const cur = before[0];
    const name = b.name === undefined ? cur.name : String(b.name).trim();
    const email = b.email === undefined ? cur.email || '' : String(b.email).trim();
    const errors = {};
    if (!name) errors.name = 'Name is required';
    if (email && !EMAIL.test(email)) errors.email = 'Not a valid email address';
    if (Object.keys(errors).length) {
      return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });
    }

    const rows = await sql()`
      UPDATE contacts SET
        name = ${name},
        role_title = ${b.role_title === undefined ? cur.role_title || '' : String(b.role_title).trim()},
        email = ${email},
        phone = ${b.phone === undefined ? cur.phone || '' : String(b.phone).trim()},
        country = ${b.country === undefined ? cur.country || '' : String(b.country).trim()},
        notes = ${b.notes === undefined ? cur.notes || '' : String(b.notes).trim()},
        company_id = ${b.company_id === undefined ? cur.company_id : b.company_id || null},
        company_name = ${b.company_name === undefined ? cur.company_name || '' : String(b.company_name).trim()},
        updated_at = now()
      WHERE id = ${id} RETURNING *`;
    return NextResponse.json({ contact: toApi(rows[0]) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    await ensureDb();
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const rows = await sql()`DELETE FROM contacts WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ deleted: 1 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
