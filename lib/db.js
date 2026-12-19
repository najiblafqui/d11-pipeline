import { neon } from '@neondatabase/serverless';
import { sampleRows } from './samples';

let ready = null;

function client() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return neon(url);
}

export function sql() {
  return client();
}

async function init() {
  const q = client();
  await q`CREATE TABLE IF NOT EXISTS opportunities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company text NOT NULL,
    contact text DEFAULT '',
    email text DEFAULT '',
    phone text DEFAULT '',
    brand text NOT NULL DEFAULT 'D11',
    stage text NOT NULL DEFAULT 'Discovery',
    value numeric(14,2) NOT NULL DEFAULT 0,
    source text DEFAULT '',
    next_action text DEFAULT '',
    next_date date,
    notes text DEFAULT '',
    is_sample boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE TABLE IF NOT EXISTS app_meta (
    key text PRIMARY KEY,
    value text NOT NULL
  )`;
  const seeded = await q`SELECT value FROM app_meta WHERE key = 'seeded'`;
  if (seeded.length === 0) {
    for (const r of sampleRows()) {
      await q`INSERT INTO opportunities (company, contact, email, phone, brand, stage, value, source, next_action, next_date, notes, is_sample)
              VALUES (${r.company}, ${r.contact}, ${r.email}, ${r.phone}, ${r.brand}, ${r.stage}, ${r.value}, ${r.source}, ${r.nextAction}, ${r.nextDate || null}, ${r.notes}, true)`;
    }
    await q`INSERT INTO app_meta (key, value) VALUES ('seeded', '1')`;
  }
}

export async function ensureDb() {
  if (!ready) ready = init().catch((e) => { ready = null; throw e; });
  return ready;
}

export function toApi(row) {
  return {
    id: row.id,
    company: row.company,
    contact: row.contact || '',
    email: row.email || '',
    phone: row.phone || '',
    brand: row.brand,
    stage: row.stage,
    value: Number(row.value || 0),
    source: row.source || '',
    nextAction: row.next_action || '',
    nextDate: row.next_date
      ? (row.next_date instanceof Date
          ? row.next_date.toISOString().slice(0, 10)
          : String(row.next_date).slice(0, 10))
      : '',
    notes: row.notes || '',
    sample: !!row.is_sample,
  };
}
