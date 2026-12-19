import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../../lib/db';
import { collect } from '../../../../lib/research';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Unattended daily run for every active target. Called by Vercel Cron.
// Guarded by a key stored in app_meta, so the schedule in vercel.json is the only caller.
export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    const url = new URL(request.url);
    const key = url.searchParams.get('key') || '';
    const rows = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!rows.length || !key || rows[0].value !== key) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }

    const targets = await q`SELECT * FROM targets WHERE active = true ORDER BY created_at`;
    const results = [];

    for (const t of targets) {
      const task = await q`INSERT INTO tasks (role_id, title, target, params, created_by, status, started_at)
        VALUES ('researcher', ${'Daily run: ' + t.name}, ${t.name}, ${JSON.stringify(t.params || {})}::jsonb, 'cron', 'running', now())
        RETURNING id`;
      try {
        const { items, log, scanned } = await collect(t.params || {});
        let stored = 0;
        for (const it of items) {
          const ins = await q`INSERT INTO findings (task_id, role_id, title, org, country, sector, summary, source_url, source_name, published_at, confidence)
            VALUES (${task[0].id}, 'researcher', ${it.title}, ${it.org || ''}, ${it.country || ''}, ${it.sector || ''},
                    ${(it.summary || '').slice(0, 900)}, ${it.url}, ${it.source_name || ''}, ${it.published || null}, 'headline')
            ON CONFLICT (source_url) DO NOTHING
            RETURNING id`;
          stored += ins.length;
        }
        const failed = log.filter((l) => !l.ok);
        const summary = `Daily run: scanned ${scanned}, stored ${stored} new` + (failed.length ? '; failed: ' + failed.map((f) => f.source).join(', ') : '');
        await q`UPDATE tasks SET status = 'done', finished_at = now(), items = ${stored}, summary = ${summary} WHERE id = ${task[0].id}`;
        results.push({ target: t.name, scanned, stored, failed: failed.map((f) => f.source) });
      } catch (e) {
        await q`UPDATE tasks SET status = 'failed', finished_at = now(), error = ${e.message} WHERE id = ${task[0].id}`;
        results.push({ target: t.name, error: e.message });
      }
    }
    return NextResponse.json({ ok: true, at: new Date().toISOString(), results });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
