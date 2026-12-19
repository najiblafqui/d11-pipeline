import { NextResponse } from 'next/server';
import { sql, ensureDb, leadApi, findingApi, iso } from '../../../lib/db';

export const dynamic = 'force-dynamic';

// Read-only feed for the D11 Command Center panel. Guarded by the same key as the cron.
export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    const key = new URL(request.url).searchParams.get('key') || '';
    const rows = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!rows.length || !key || rows[0].value !== key) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }

    const [findings, leads, drafts, counts] = await Promise.all([
      q`SELECT * FROM findings ORDER BY created_at DESC LIMIT 8`,
      q`SELECT * FROM leads ORDER BY (next_date IS NULL), next_date LIMIT 12`,
      q`SELECT id, role_id, kind, language, title, status, created_at FROM drafts ORDER BY created_at DESC LIMIT 8`,
      q`SELECT
          (SELECT count(*)::int FROM findings) AS findings,
          (SELECT count(*)::int FROM findings WHERE status = 'new') AS new_findings,
          (SELECT count(*)::int FROM leads) AS leads,
          (SELECT count(*)::int FROM drafts) AS drafts,
          (SELECT count(*)::int FROM leads WHERE next_date < CURRENT_DATE) AS late_leads,
          (SELECT max(finished_at) FROM tasks WHERE status = 'done') AS last_run`,
    ]);

    const today = new Date().toISOString().slice(0, 10);
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      engine: 'D11 Pipeline',
      counts: {
        ...counts[0],
        lastRun: counts[0].last_run ? new Date(counts[0].last_run).toISOString() : null,
      },
      findings: findings.map(findingApi),
      leads: leads.map((l) => ({ ...leadApi(l), late: !!l.next_date && iso(l.next_date) < today })),
      drafts: drafts.map((d) => ({ id: d.id, roleId: d.role_id, kind: d.kind, language: d.language, title: d.title, status: d.status })),
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
