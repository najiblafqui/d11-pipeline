import { NextResponse } from 'next/server';
import { sql, ensureDb } from '../../../lib/db';
import { buildPartnerFile, fileText } from '../../../lib/partnerfile';

export const dynamic = 'force-dynamic';

async function ensure(q) {
  await q`CREATE TABLE IF NOT EXISTS partner_files (
    lead_id uuid PRIMARY KEY, company text NOT NULL, body text NOT NULL, data jsonb NOT NULL,
    generated_at timestamptz NOT NULL DEFAULT now()
  )`;
}

export async function GET(request) {
  try {
    await ensureDb();
    const q = sql();
    await ensure(q);
    const rows = await q`SELECT lead_id, company, body, data, generated_at FROM partner_files ORDER BY company`;
    return NextResponse.json({ count: rows.length, files: rows });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// Build the file for every counterparty from stored material only: leads, their findings, their verified routes.
export async function POST(request) {
  try {
    await ensureDb();
    const q = sql();
    await ensure(q);
    const key = new URL(request.url).searchParams.get('key') || '';
    const k = await q`SELECT value FROM app_meta WHERE key = 'cron_key'`;
    if (!k.length || String(k[0].value) !== key) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const leads = await q`SELECT * FROM leads ORDER BY company`;
    const findings = await q`SELECT id, title, org, summary, source_url, source_name, published_at FROM findings ORDER BY created_at DESC LIMIT 500`;
    let n = 0;
    for (const lead of leads) {
      const data = buildPartnerFile(lead, findings);
      const body = fileText(lead, data);
      await q`INSERT INTO partner_files (lead_id, company, body, data, generated_at)
        VALUES (${lead.id}, ${lead.company}, ${body}, ${JSON.stringify(data)}::jsonb, now())
        ON CONFLICT (lead_id) DO UPDATE SET company = ${lead.company}, body = ${body},
          data = ${JSON.stringify(data)}::jsonb, generated_at = now()`;
      n++;
    }
    return NextResponse.json({ ok: true, built: n });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
