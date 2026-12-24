# D11 Command Center — the company in one room

Next.js app on Vercel with a Neon Postgres database. It holds the Command Center's own records
(employees, CRM and partners, people, projects, opportunities, knowledge, governance, departments,
tasks) and the D11 pipeline board that reads the same opportunities.

- Live: https://d11-pipeline.vercel.app/command
- Hosting: Vercel Hobby (Next.js 15 app router + API routes)
- Database: Neon Postgres, Frankfurt, free plan (`DATABASE_URL` env var)
- Access: one shared code in `APP_PASSCODE`, checked by `middleware.js`; `/unlock` sets a signed
  cookie for a year on that device.

## Pages

- `/` the opportunity board: every deal, by stage, with market, next action and date.
- `/team` the AI workforce: roles, targets, findings, leads, drafts, the daily brief.
- `/command` the Command Center: morning brief, the office, and the record modules.
- `/unlock` the access code.

## Data model

- `cc_records` one row per record, keyed by `module` (`employees`, `crm`, `projects`,
  `opportunities`, `knowledge`, `governance`, `departments`, `tasks`), with a `data` jsonb for the
  fields the screens show. Companies are `module = 'crm'`.
- `contacts` people, each linked to a company record by `company_id` (one company, many people).
  `company_name` keeps the employer as the source recorded it; `source_record_id` is the record a
  contact came from, and `legacy` keeps that record whole.
- `record_history` every create, edit, restore, delete and move, so a wrong change can be seen and
  undone.
- Engine tables behind `/team`: `roles`, `targets`, `tasks`, `findings`, `leads`, `drafts`,
  `briefs`, `sent_letters`, `partner_files`, `funds`, `orders`, `ledger`, `hr_needs`, `notes`,
  `cycle_runs`.
- `opportunities` is the retired prototype table. The board no longer reads it: both the board and
  the Command Center's Opportunities module read `cc_records` where `module = 'opportunities'`, so
  one deal is one record. Its demo rows are deleted and never seeded again.

The schema is created on first request (`lib/db.js`).

## Run locally

```bash
npm install
npm run dev
```

Set `DATABASE_URL` (and `APP_PASSCODE`) in `.env.local`.

## Deploy

Every push to `main` deploys to Vercel.
