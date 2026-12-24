import { neon } from '@neondatabase/serverless';
import { sampleRows } from './samples';
import { formatPhone } from './phone';
import { ROLES } from './roles';
import { SEED_TARGETS } from './research';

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

  await q`CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY, value text NOT NULL)`;

  // A contact field holds a person or a role, never a summary of the record.
  // Older imports wrote shapes like "62 · relationship · Prospects · Dubai & UAE" into it.
  await q`CREATE TABLE IF NOT EXISTS record_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id text NOT NULL, module text NOT NULL, action text NOT NULL,
    before jsonb, after jsonb, changed text[] NOT NULL DEFAULT '{}',
    at timestamptz NOT NULL DEFAULT now(), by_who text DEFAULT 'Najib'
  )`;
  try {
    const dirty = await q`SELECT id, module, subtitle, data FROM cc_records
      WHERE module = 'crm' AND subtitle ~ '^[0-9]+[[:space:]]*·'`;
    for (const r of dirty) {
      const clean = String((r.data && r.data.contact) || '');
      await q`UPDATE cc_records SET subtitle = ${clean} WHERE id = ${r.id}`;
      await q`INSERT INTO record_history (record_id, module, action, before, after, changed, by_who)
        VALUES (${r.id}, ${r.module}, 'cleaned', ${JSON.stringify({ subtitle: r.subtitle })}::jsonb,
                ${JSON.stringify({ subtitle: clean })}::jsonb, ${['subtitle']}, 'migration')`;
    }
  } catch (e) {}

  await q`CREATE TABLE IF NOT EXISTS roles (
    id text PRIMARY KEY,
    name text NOT NULL,
    title text NOT NULL,
    purpose text DEFAULT '',
    output_label text DEFAULT '',
    output_table text DEFAULT '',
    runs_where text DEFAULT 'agent',
    status text DEFAULT 'agent',
    reports_to text,
    position int DEFAULT 0,
    source text DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS targets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    params jsonb NOT NULL DEFAULT '{}'::jsonb,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id text NOT NULL,
    title text NOT NULL,
    target text DEFAULT '',
    params jsonb NOT NULL DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'queued',
    created_by text DEFAULT 'founder',
    created_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    finished_at timestamptz,
    error text DEFAULT '',
    summary text DEFAULT '',
    items int NOT NULL DEFAULT 0
  )`;

  await q`CREATE TABLE IF NOT EXISTS findings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id uuid,
    role_id text NOT NULL DEFAULT 'researcher',
    title text NOT NULL,
    org text DEFAULT '',
    country text DEFAULT '',
    sector text DEFAULT '',
    summary text DEFAULT '',
    source_url text NOT NULL,
    source_name text DEFAULT '',
    published_at date,
    confidence text DEFAULT 'headline',
    status text NOT NULL DEFAULT 'new',
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE UNIQUE INDEX IF NOT EXISTS findings_source_url_key ON findings (source_url)`;

  await q`CREATE TABLE IF NOT EXISTS leads (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company text NOT NULL,
    contact text DEFAULT '',
    role_title text DEFAULT '',
    country text DEFAULT '',
    stage text NOT NULL DEFAULT 'New',
    next_action text DEFAULT '',
    next_date date,
    owner text DEFAULT 'Forge',
    source_url text DEFAULT '',
    finding_id uuid,
    notes text DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS notes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key text NOT NULL,
    value text NOT NULL,
    tags text DEFAULT '',
    updated_by text DEFAULT 'Atlas',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS ledger (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL DEFAULT 'expense',
    label text NOT NULL,
    amount numeric(14,2) NOT NULL DEFAULT 0,
    currency text NOT NULL DEFAULT 'USD',
    counterparty text DEFAULT '',
    due_date date,
    status text NOT NULL DEFAULT 'open',
    source text DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS hr_needs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_title text NOT NULL,
    why text DEFAULT '',
    cost_note text DEFAULT '',
    priority text NOT NULL DEFAULT 'medium',
    status text NOT NULL DEFAULT 'open',
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS briefs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS drafts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id text NOT NULL DEFAULT 'marketing',
    lead_id uuid,
    kind text NOT NULL DEFAULT 'offer',
    language text NOT NULL DEFAULT 'en',
    title text NOT NULL,
    body text NOT NULL,
    status text NOT NULL DEFAULT 'draft',
    created_at timestamptz NOT NULL DEFAULT now()
  )`;

  await q`CREATE TABLE IF NOT EXISTS cc_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    module text NOT NULL,
    external_id text NOT NULL,
    title text DEFAULT '',
    subtitle text DEFAULT '',
    status text DEFAULT '',
    data jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE UNIQUE INDEX IF NOT EXISTS cc_records_module_ext_key ON cc_records (module, external_id)`;

  // People live apart from companies: one company record, many people under it.
  // company_id links to the company record in cc_records (module 'crm'); company_name
  // keeps the employer exactly as the source recorded it when no company record exists.
  await q`CREATE TABLE IF NOT EXISTS contacts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid REFERENCES cc_records(id) ON DELETE SET NULL,
    company_name text DEFAULT '',
    name text NOT NULL,
    role_title text DEFAULT '',
    email text DEFAULT '',
    phone text DEFAULT '',
    country text DEFAULT '',
    status text DEFAULT 'unverified',
    notes text DEFAULT '',
    source_url text DEFAULT '',
    source_record_id text UNIQUE,
    legacy jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE INDEX IF NOT EXISTS contacts_company_idx ON contacts (company_id)`;

  // The demo rows are gone for good: seed only once, and never again after they are deleted.
  const seeded = await q`SELECT value FROM app_meta WHERE key = 'seeded'`;
  if (seeded.length === 0) {
    for (const r of sampleRows()) {
      await q`INSERT INTO opportunities (company, contact, email, phone, brand, stage, value, source, next_action, next_date, notes, is_sample)
              VALUES (${r.company}, ${r.contact}, ${r.email}, ${r.phone}, ${r.brand}, ${r.stage}, ${r.value}, ${r.source}, ${r.nextAction}, ${r.nextDate || null}, ${r.notes}, true)`;
    }
    await q`INSERT INTO app_meta (key, value) VALUES ('seeded', '1')`;
  }

  for (const r of ROLES) {
    await q`INSERT INTO roles (id, name, title, purpose, output_label, output_table, runs_where, status, reports_to, position, source)
            VALUES (${r.id}, ${r.name}, ${r.title}, ${r.purpose}, ${r.output_label}, ${r.output_table},
                    ${r.runs_where}, ${r.status}, ${r.reports_to}, ${r.position}, ${r.source})
            ON CONFLICT (id) DO UPDATE SET
              name = EXCLUDED.name, title = EXCLUDED.title, purpose = EXCLUDED.purpose,
              output_label = EXCLUDED.output_label, output_table = EXCLUDED.output_table,
              runs_where = EXCLUDED.runs_where, status = EXCLUDED.status,
              reports_to = EXCLUDED.reports_to, position = EXCLUDED.position, source = EXCLUDED.source,
              updated_at = now()`;
  }

  const t = await q`SELECT count(*)::int AS n FROM targets`;
  if (t[0].n === 0) {
    for (const tg of SEED_TARGETS) {
      await q`INSERT INTO targets (name, params) VALUES (${tg.name}, ${JSON.stringify(tg.params)}::jsonb)`;
    }
  }
}

export async function ensureDb() {
  if (!ready) ready = init().catch((e) => { ready = null; throw e; });
  return ready;
}

const iso = (d) => {
  if (!d) return '';
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
};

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
    nextDate: iso(row.next_date),
    notes: row.notes || '',
    sample: !!row.is_sample,
  };
}

export function leadApi(r) {
  return {
    id: r.id, company: r.company, contact: r.contact || '', roleTitle: r.role_title || '',
    country: r.country || '', stage: r.stage, nextAction: r.next_action || '',
    nextDate: iso(r.next_date), owner: r.owner || '', sourceUrl: r.source_url || '',
    findingId: r.finding_id || null, notes: r.notes || '',
    email: r.email || '', emailStatus: r.email_status || '', emailSourceUrl: r.email_source_url || '',
    emailSourceTitle: r.email_source_title || '', emailReadAt: iso(r.email_read_at), emailReason: r.email_reason || '',
    route: r.route || '', formUrl: r.form_url || '', formTitle: r.form_title || '', formStatus: r.form_status || '',
    formRef: r.form_ref || '', formAt: iso(r.form_at), phone: formatPhone(r.phone || ''), phoneUrl: r.phone_url || '',
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

export function findingApi(r) {
  return {
    id: r.id, title: r.title, org: r.org || '', country: r.country || '', sector: r.sector || '',
    summary: r.summary || '', sourceUrl: r.source_url, sourceName: r.source_name || '',
    publishedAt: iso(r.published_at), confidence: r.confidence || '', status: r.status,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

export function taskApi(r) {
  return {
    id: r.id, roleId: r.role_id, title: r.title, target: r.target || '', status: r.status,
    createdBy: r.created_by || '', summary: r.summary || '', error: r.error || '',
    items: Number(r.items || 0),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    finishedAt: r.finished_at ? (r.finished_at instanceof Date ? r.finished_at.toISOString() : String(r.finished_at)) : '',
  };
}

export { iso };
