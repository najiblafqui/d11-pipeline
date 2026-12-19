# D11 Pipeline — opportunity board (prototype)

A small, real prototype of an opportunities/CRM board for D11 Group and Omega Seventh:
companies and contacts with stage, value, source, next action and date, with add/edit/filter.

**Status: v0.2.** Rows live in Postgres (Neon, free plan) behind API routes, so the same board
opens on phone and laptop. There is no login yet: anyone with the URL can read and edit. The rows
shipped with the app are clearly marked samples and can be deleted in one click.

- Live: https://d11-pipeline.vercel.app/ (one shared access code, remembered per device)
- Hosting: Vercel Hobby (Next.js app + API routes)
- Database: Neon Postgres, Frankfurt, free plan (`DATABASE_URL` env var)

## Run locally

```bash
npm install
npm run dev
```

## Access code

The whole app (pages and `/api/*`) sits behind a single access code set in the `APP_PASSCODE`
environment variable. `middleware.js` checks a signed cookie; `/unlock` sets it for a year on that
device. Change the code by updating the env var and redeploying: every device has to unlock again.

## Database

`DATABASE_URL` points at the Neon Postgres branch. The schema is created on first request
(`opportunities`, `app_meta`) and the sample rows are seeded once.

## Deploy

Every push to `main` deploys to Vercel. The old GitHub Pages URL redirects here.

## What it does not do yet

- One shared passcode, not per-person accounts: anyone with the code can edit everything.
- No activity log of who changed what.
- No contacts table separate from opportunities, no attachments, no activity log.
- No email or reminder sending; JSON export is the only way out.
