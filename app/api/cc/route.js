import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { MODULES, validate, describeChange } from '../../../lib/schema';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    const module = new URL(request.url).searchParams.get('module');
    const historyOf = new URL(request.url).searchParams.get('history');
    await q`CREATE TABLE IF NOT EXISTS record_history (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      record_id text NOT NULL, module text NOT NULL, action text NOT NULL,
      before jsonb, after jsonb, changed text[] NOT NULL DEFAULT '{}',
      at timestamptz NOT NULL DEFAULT now(), by_who text DEFAULT 'Najib'
    )`;
    if (historyOf) {
      const rows = await q`SELECT id, action, before, after, changed, at, by_who FROM record_history
        WHERE record_id = ${historyOf} ORDER BY at DESC LIMIT 30`;
      return NextResponse.json({ record_id: historyOf, history: rows });
    }
    if (module === 'schema') return NextResponse.json({ modules: MODULES });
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

    // Add a record: validated against the module schema, then written once.
    if (b.create) {
      const module = String(b.create.module || '');
      if (!MODULES[module]) return NextResponse.json({ error: 'unknown module' }, { status: 400 });
      const { values, data, errors } = validate(module, b.create);
      if (errors) return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });
      const rows = await q`INSERT INTO cc_records (module, external_id, title, subtitle, status, data)
        VALUES (${module}, ${module + '-' + Date.now()}, ${values.title}, ${values.subtitle || ''},
                ${values.status || 'active'}, ${JSON.stringify(data)}::jsonb)
        RETURNING id, module, external_id, title, subtitle, status, data`;
      await q`INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
        VALUES (${rows[0].id}, ${module}, 'created', null, ${JSON.stringify(rows[0])}::jsonb, ${Object.keys(data)}, 'Najib')`;
      return NextResponse.json({ record: rows[0] }, { status: 201 });
    }

    // Edit a record: same schema, and the previous state is kept so a wrong edit can be seen and undone.
    if (b.update) {
      const before = await q`SELECT id, module, title, subtitle, status, data FROM cc_records WHERE id = ${id}`;
      if (!before.length) return NextResponse.json({ error: 'not found' }, { status: 404 });
      const module = before[0].module;
      const merged = { ...(before[0].data || {}), ...(b.update.data || {}),
        title: b.update.title ?? before[0].title, subtitle: b.update.subtitle ?? before[0].subtitle,
        status: b.update.status ?? before[0].status };
      const keep = { status: before[0].status, title: before[0].title, subtitle: before[0].subtitle,
        ...Object.fromEntries(Object.entries(before[0].data || {})) };
      const { values, data, errors } = validate(module, merged, keep);
      if (errors) return NextResponse.json({ error: 'validation', fields: errors }, { status: 422 });
      // Keep every field the record already carried; the schema only governs the fields the form edits.
      const mergedData = { ...(before[0].data || {}), ...data };
      const rows = await q`UPDATE cc_records SET title = ${values.title}, subtitle = ${values.subtitle || ''},
          status = ${values.status || before[0].status}, data = ${JSON.stringify(mergedData)}::jsonb
        WHERE id = ${id} RETURNING id, module, title, subtitle, status, data`;
      const flat = (r, d) => ({ title: r.title, subtitle: r.subtitle || '', status: r.status, ...(d || {}) });
      const changed = describeChange(flat(before[0], before[0].data), flat(rows[0], mergedData));
      await q`INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
        VALUES (${id}, ${module}, 'edited', ${JSON.stringify(before[0])}::jsonb, ${JSON.stringify(rows[0])}::jsonb, ${changed}, 'Najib')`;
      return NextResponse.json({ record: rows[0], changed });
    }

    // Put a record back the way it was before an edit, and keep that too.
    if (b.restore) {
      const cur = await q`SELECT id, module, title, subtitle, status, data FROM cc_records WHERE id = ${id}`;
      if (!cur.length) return NextResponse.json({ error: 'not found' }, { status: 404 });
      const h = await q`SELECT before FROM record_history WHERE record_id = ${id} AND action = 'edited' AND before IS NOT NULL ORDER BY at ASC LIMIT 1`;
      if (!h.length) return NextResponse.json({ error: 'no earlier version stored' }, { status: 404 });
      const was = h[0].before;
      const rows = await q`UPDATE cc_records SET title = ${was.title}, subtitle = ${was.subtitle || ''},
          status = ${was.status || cur[0].status}, data = ${JSON.stringify(was.data || {})}::jsonb
        WHERE id = ${id} RETURNING id, module, title, subtitle, status, data`;
      await q`INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
        VALUES (${id}, ${cur[0].module}, 'restored', ${JSON.stringify(cur[0])}::jsonb, ${JSON.stringify(rows[0])}::jsonb, ${describeChange(cur[0], rows[0])}, 'Najib')`;
      return NextResponse.json({ record: rows[0], restored: true });
    }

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
