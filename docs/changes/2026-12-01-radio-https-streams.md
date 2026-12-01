---
doc_type: change
title: "Radio: direct HTTPS streams instead of the 60-second serverless proxy"
doc_id: "CHG-0019"
date: "2026-12-01"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: draft
scope: [radio, audio, api, docs]
related_files:
  - constants/radioStationsData.ts
  - context/features/RadioContext.tsx
  - app/api/radio-proxy/route.ts
  - next.config.mjs
  - tests/e2e/security.spec.ts
  - tests/unit/radioStations.test.ts
related_docs:
  - docs/changes/2026-11-30-global-audio-player.md
  - docs/api.md
  - docs/project-overview.md
---

# Radio HTTPS streams

## Progress

- [x] Root cause confirmed
- [x] Station URLs migrated to HTTPS
- [x] Proxy removed
- [x] Typecheck + lint pass
- [ ] Committed (awaiting manual test)

## Root cause

Most stations used `http://live.mp3quran.net:<port>`. Because the site is served
over HTTPS, those streams were routed through `/api/radio-proxy`, which sets
`maxDuration = 60`.

The deployed proxy closed after ~61 seconds (verified with a direct request).
`RadioContext` interprets the closed stream as `ended`/`error` and reconnects,
which caused the periodic stop/resume. The upstream station itself was healthy:
the same route streamed for 95 seconds locally.

## Fix

- Replaced every station URL with a direct HTTPS endpoint from the official
  mp3Quran radio API (`backup.qurango.net`, `qurango.net`).
- Removed the `/api/radio-proxy` route and its security test.
- `RadioContext` now sets the station URL directly and calls `audio.load()` so a
  reconnect always opens a fresh stream.
- Removed the old `http://live.mp3quran.net:9998` general stream.
- Added CSP entries for the HTTPS stream hosts (still report-only).
- Added a unit test that rejects non-HTTPS, proxy, or unknown-host URLs.

Two translation streams that had no HTTPS equivalent (Pickthall and Saheeh
International) were removed; the rest of the translations remain.

Cairo and Saudi Quran Radio were not added: their public RadioJar endpoints
redirect from HTTPS to plain HTTP, which browsers block on an HTTPS page. Adding
them cleanly needs a dedicated long-lived proxy or a separate resolver.

## Verification

- All 122 station URLs use `https://` and known hosts.
- Playwright playback of a direct station exceeded the old 60-second boundary
  with no proxy requests and no reconnect.
- `npm run typecheck`, `npm run check:ui`, `npm run check:copy`, ESLint, and unit
  tests pass.
