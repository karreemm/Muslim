---
doc_type: guide
title: "Operations Guide"
last_updated: "2026-11-21"
status: active
---

# Operations Guide

The app is stateless. All state is in the browser except Sadaqa Jariyah memorials
and optional first-party analytics events, which live in Supabase. There is no
session store, queue, or in-app cron.

## Environments

| Environment | URL | Database |
|---|---|---|
| Local | `http://localhost:3000` | `.env.local` |
| Preview (PR) | Vercel preview URL | **not** production Supabase |
| Production | `NEXT_PUBLIC_SITE_URL` (currently `https://muslim-one.vercel.app`) | Production Supabase |

Set `NEXT_PUBLIC_SITE_URL` per environment so canonical URLs, Open Graph,
JSON-LD, sitemap, robots, share links, and `llms.txt` all use the same origin.
Changing that one value and redeploying is the only URL update required when
moving to a custom domain.

## Environment variables

| Variable | Scope | Required | Purpose |
|---|---|---|---|
| `SUPABASE_URL` | server | yes | Supabase REST base |
| `SUPABASE_SERVICE_ROLE_KEY` | server | yes | REST auth (bypasses RLS) |
| `SUPABASE_SADAQA_TABLE` | server | no | Defaults to `sadaqa_garya_records` |
| `HADITH_API_KEY` | server | yes | Hadith upstream |
| `HADITH_API_BASE_URL` | server | no | Defaults to `https://hadithapi.com/api` |
| `NEXT_PUBLIC_SITE_URL` | public | yes in production | Single origin for canonical/OG/JSON-LD/sitemap/share/llms URLs |
| `ANALYTICS_SUPABASE_URL` | server | no | Dedicated analytics Supabase project URL |
| `ANALYTICS_SUPABASE_SERVICE_ROLE_KEY` | server | no | Analytics DB write/read key (server-only) |
| `ANALYTICS_TABLE` | server | no | Defaults to `site_analytics_events` |
| `ANALYTICS_HASH_SALT` | server | no | HMAC salt for hashing anonymous visitor/session IDs |
| `ANALYTICS_DASHBOARD_PASSWORD` | server | no | Password for the private `/insights` dashboard (12+ characters) |
| `ANALYTICS_SESSION_SECRET` | server | no | Signs dashboard session cookies (32+ characters) |

Analytics is optional: if its variables are missing, event collection is a no-op
and `/insights` shows a setup notice. Never commit real analytics values; keep
all of them server-only (no `NEXT_PUBLIC_` prefix).

`lib/env.ts` validates lazily, so a missing value fails on first use rather than at
build time. After adding or rotating a variable: update `.env.example`, Vercel
(Production **and** Preview), GitHub Actions secrets if a workflow needs it, then
redeploy.

## Supabase

Table `sadaqa_garya_records`: `id`, `slug` (unique), `name_en`, `name_ar`,
`message_en`, `message_ar`, `created_at`, `delete_token_hash`.

- Access is server-side with the service-role key. Keep RLS enabled with no `anon`
  policies; the schema revokes `anon` and `authenticated`.
- Schema changes are additive: add nullable, deploy code, backfill, then constrain.
- Free projects pause after 7 days idle. The daily keep-alive workflow
  (`04:17 UTC`) pings the table; run `npm run keepalive` manually if needed.
  Required secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- If paused: Sadaqa routes return 500 while the rest of the app still works.

## Analytics

Table `site_analytics_events` stores anonymous, hashed event data. Apply
`data/analytics/analytics_schema.sql` in the analytics Supabase project (a
dedicated project is recommended when available; the current production schema
is applied in the existing Muslim project as a separately protected table). The
schema file is safe to publish; it contains no data or keys.

- The browser sends events to `POST /api/analytics/collect`; the route validates
  them, hashes visitor/session IDs with `ANALYTICS_HASH_SALT`, and inserts with the
  server-only service-role key. It never returns analytics data.
- Public clones have no env values, so collection is disabled and `/insights`
  shows a not-configured notice. RLS is enabled with no `anon`/`authenticated`
  policies and both roles are revoked.
- `/insights` is server-rendered behind `ANALYTICS_DASHBOARD_PASSWORD` with a
  signed HttpOnly cookie (`ANALYTICS_SESSION_SECRET`), rate-limited login, and
  `noindex`. It never exposes raw events or keys; only aggregates reach the
  authenticated browser.
- Preview deployments (`VERCEL_ENV !== "production"`) ignore collection events.
- Feature events are defined in `lib/analytics/shared.ts`; add new events there
  and in the relevant feature component.

## Deploy

```bash
npm run check
npm run build
npm run test:e2e
```

Before deploying: no `.env*` staged, `NEXT_PUBLIC_SITE_URL` correct, new env vars in
Vercel, schema changes applied. Headers and CSP come from `next.config.mjs` — do
not duplicate them in the dashboard. Production strips `console.log`/`debug`.

**Rollback:** Vercel → Deployments → previous → Promote to Production. Then revert
the commit. Database changes are additive, so no schema rollback is needed.

## Caching and invalidation

- Public content routes are statically prerendered or ISR-cached: Read Quran
  surahs/juz, azkar categories, Listen reciter pages, hadith books/chapters, and
  Sadaqa Jariyah memorial pages. Private/local routes (favourites, saved ayahs,
  khatmat, sadaqat, recitation/history, `/more`) stay dynamic, `no-store`, and
  `noindex`.
- `proxy.ts` only runs for `/`, unprefixed legacy links, unsupported locales,
  and the `/more` gate. It does not set the language cookie on public localized
  pages; `LanguageContext` syncs that cookie on the client instead. Public HTML
  therefore has no `Set-Cookie` and can be cached at the CDN edge.
- `_next/static` and versioned `/layout/*?v=hash`, `/fonts/*?v=…`, and
  `/tilawa/*` assets are immutable. Unversioned `/icons` and `/images` use a
  one-day revalidating cache so icon updates are not stuck for a year.
- Sadaqa memorial API reads use a short public `s-maxage=60` window with
  stale-while-revalidate. Create/delete mutations return `no-store`; if a
  memorial changes and a CDN copy is stale, purge the affected path or wait for
  the short TTL.
- `app/manifest.webmanifest` stays `no-store` intentionally because it varies
  by theme/palette cookies.
- `/llms.txt`, `/robots.txt`, and `/sitemap.xml` are publicly cacheable.
  `/sitemap.xml` is a single URL set containing static pages, surahs, juz,
  hadith books and chapters from the committed `data/hadith/chapters.json`
  index, reciter landing pages, azkar categories, and `/recitation`. Reciter
  surah pages are intentionally excluded until they are server-rendered with
  unique content. Missing or empty hadith chapter index data fails the build
  instead of silently dropping URLs. Recitation history stays noindex.
- Memorial pages default to `noindex`; creators can opt in to indexing from
  the create form (`indexable` column, default `false`).
- The service worker (`/sw.js`) caches the offline shell, visited HTML
  (network-first), hashed assets/fonts/layout data, and never caches API,
  recitation model assets, or Next RSC payloads. Its cache version follows the
  deployment commit so old caches are cleaned on activation.

## Quran layout cache

The generated layout is static under `public/layout/`: `index.json`,
`pages/{1..604}.json`, and the build/validation reports. The app requests every
layout file with `?v=<content hash>` from `lib/quranLayout/generated.ts`.
`next.config.mjs` sends `Cache-Control: public, max-age=31536000, immutable` only
when `?v=` is present; requests without it get `no-cache, must-revalidate`.

Vercel's CDN cache key includes the deployment URL but ignores query strings for
static files
([Vercel cache keys](https://vercel.com/docs/caching/cdn-cache/purge)). A new
deployment therefore gets fresh static entries, while `?v=` still separates
browser caches. If the layout is served by another CDN, confirm that CDN includes
the query string in its cache key; otherwise rely on deployment-scoped
invalidation.

Regenerate with `npm run build:quran-layout`; use
`npm run build:quran-layout:rehash` when only build logic changed and the
committed data is unchanged. `npm run check:quran-layout` fails if the files and
the generated hash disagree and runs in CI without the QUL sources.

The QUL files needed only for a full regeneration live in `data/layout/` and are
not tracked in Git. See `data/layout/README.md` for the exact filenames and
download links. Normal builds, tests, CI, and deployment do not need them.

## Monitoring

Vercel function logs are the operational sink; first-party analytics events live
only in the private analytics Supabase project and are viewed through `/insights`.
Watch for:

- `GET/POST /api/sadaqa-garya failed` → Supabase paused, wrong key, or table name.
- `POST /api/analytics/collect failed` → analytics Supabase paused, wrong key, or
  table missing.
- Repeated `429` → a client is spamming create/delete or analytics ingestion.
- New `script-src`/`connect-src` CSP reports after a deploy → add the origin or fix
  the inline script.

Never log request bodies, tokens, or personal data.

## Runbooks

**Leaked key** — rotate in the provider, update Vercel + GitHub secrets, redeploy,
check Supabase logs for abuse. Rotate before investigating; rewrite history only if
needed.

**Sadaqa 500** — confirm env vars, project not paused, table name. Run
`npm run keepalive` with the same credentials.

**Spam** — limits are per instance; if abuse persists add a shared limiter
(Upstash/KV) or a CAPTCHA, or disable create temporarily.

**CSP enforcement** — collect reports for a week, fix or allowlist origins, replace
inline scripts with nonces, then switch the header name in `next.config.mjs`.

## Maintenance

| Cadence | Task |
|---|---|
| Weekly | Skim logs for Sadaqa 500s and new CSP violations |
| Monthly | `npm audit`, merge Dependabot, confirm keep-alive ran |
| Quarterly | Rotate the service-role key; review RLS grants and rate limits |

Secrets stay server-side; only `NEXT_PUBLIC_*` reaches the browser. Headers and
CSP live in `next.config.mjs`.
