# D11 Pipeline — opportunity board (prototype)

A small, real prototype of an opportunities/CRM board for D11 Group and Omega Seventh:
companies and contacts with stage, value, source, next action and date, with add/edit/filter.

**Status: prototype v0.1.** Data is stored locally in the browser (localStorage). There is no
backend, no login, no sync between devices and no real company data. The rows shipped with the
app are clearly marked samples.

## Run locally

```bash
npm install
npm run dev
```

## Build a static site

```bash
NEXT_PUBLIC_BASE_PATH=/d11-pipeline npm run build   # outputs ./out
```

## Deploy

The live site is served from the `gh-pages` branch by GitHub Pages:
https://najiblafqui.github.io/d11-pipeline/

## What it does not do yet

- No database: rows live in one browser only (Postgres/Neon is the next step).
- No auth and no multi-user access.
- No email or reminder sending; JSON export is the only way out of the browser.
