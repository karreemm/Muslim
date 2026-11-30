---
doc_type: change
title: "mp3Quran Listen mode: catalogue, filters, routes, and full-surah player"
doc_id: "CHG-0016"
date: "2026-11-30"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: review
scope: [listen-quran, audio, data, seo, docs]
related_files:
  - data/audio/mp3quran-editions.template.csv
  - data/audio/mp3quran-index.json
  - public/data/listenQuran/mp3quran-catalog.json
  - scripts/audio/mp3quran-editions.mjs
  - scripts/audio/apply-mp3quran-editions.mjs
  - lib/services/listenQuran/mp3quran.ts
  - app/[locale]/(pages)/listen-quran/ListenQuran.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/page.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/[surah]/page.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/layout.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/[surah]/layout.tsx
  - app/sitemap.ts
  - components/general/audio-player/AudioPlayer.tsx
  - components/seo/JsonLd.tsx
  - app/api/download-audio/route.ts
  - next.config.mjs
related_docs:
  - docs/api.md
  - docs/project-overview.md
  - THIRD_PARTY_LICENSES.md
---

# mp3Quran Listen mode

## Progress

- [x] Analysis complete
- [x] Implementation complete
- [ ] Tests added/updated
- [x] Typecheck + lint pass
- [x] Docs updated
- [x] Verified on a running build
- [x] Ready for review

## Summary

- Listen now uses mp3Quran full-surah recordings: 296 editions across 241 reciters, 18 rewayat, and 5 styles.
- Two independent filters (rewaya and style), defaulting to Hafs and Murattal, 24 cards per page.
- New routes: `/listen-quran` → `/listen-quran/reciter/[id]` → `/listen-quran/reciter/[id]/[surah]`.
- Full-surah player with play/pause, ±15 seconds, slider, favourite, share, and per-surah download. No ayah controls.
- Each edition card has an icon-only star (same treatment as radio favourites); starred editions appear in a section at the top, showing rewaya and style so one reciter can be starred once per rewaya/style.
- The catalogue uses a sticky search/filter bar modelled on the read-quran navbar, with microphone cards, `rewaya (style)`, and "complete mushaf" / surah-count text.
- Listen audio runs through the same global `AudioPlayer` component in a constrained mode: no ayah transport, no ayah tracker, and no move-to-ayah; the right side shows the surah and the reciter only.
- Legacy `?surah=` links and the 14 old `ar.*` reciter links redirect to the matching mp3Quran edition.

## Context / Problem

- The old Listen page was a per-ayah AlQuran Cloud player with 14 editions and no rewaya/style filters.
- mp3Quran exposes 244 reciters and 299 editions with inconsistent naming (machine-translated English, style qualifiers inside the edition name).
- Three editions are recited by women and must be excluded by product decision.
- 86 editions are partial (fewer than 114 surahs), so the surah grid cannot assume 114.

## Scope

### In scope

- Reviewed mp3Quran catalogue (CSV → JSON pipeline).
- Listen catalogue UI, filters, pagination.
- Edition surah list with search.
- Full-surah player, favourite, share, download.
- Legacy redirects.
- SEO metadata, sitemap, JSON-LD, copy.
- CSP and download allowlist for `cdn.mp3quran.net`.

### Out of scope

- Ayah-level listening in Listen mode.
- Server rendering of the full catalogue grid (currently fetched client-side).
- Sitemap entries for individual surah pages.

## Changes

| Area | File(s) | What changed / why |
|------|---------|--------------------|
| Catalogue data | `data/audio/mp3quran-editions.template.csv`, `public/data/listenQuran/mp3quran-catalog.json` | Reviewed sheet and runtime catalogue. 296 editions; 3 female reciters removed; rewayat/styles normalised. |
| Pipeline | `scripts/audio/mp3quran-editions.mjs`, `scripts/audio/apply-mp3quran-editions.mjs` | Fetch/review and CSV → JSON steps, with the exclusion list enforced in both. |
| Light index | `data/audio/mp3quran-index.json` | Names, rewayat, styles, server, and surah counts for server metadata and sitemap without bundling the full catalogue. |
| Service | `lib/services/listenQuran/mp3quran.ts` | Types, cached catalogue fetch, URL builder, legacy id map, defaults. |
| Catalogue page | `ListenQuran.tsx` | Filters, 24-per-page pagination, incomplete-edition badges, legacy `?surah=` redirect. |
| Edition page | `reciter/[id]/page.tsx` | Surah grid limited to `surahList`, search, legacy id/`?surah=` redirects. |
| Play page | `reciter/[id]/[surah]/page.tsx` | Full-surah audio, ±15 s, slider, favourite, share, download, next/previous surah. |
| Starring | `hooks/listenQuran/useStarredEditions.ts`, `ListenQuran.tsx` | Icon-only star per edition, stored by edition id in `starredListenEditions`, listed at the top with rewaya/style. |
| Player | `AudioPlayer.tsx` | New `quran:stop` event hides and pauses the global per-ayah player on entering Listen. |
| SEO | `[id]/layout.tsx`, `[id]/[surah]/layout.tsx`, `app/sitemap.ts`, `components/seo/JsonLd.tsx` | Reciter/surah metadata, 296 × 2 sitemap entries, `AudioObject` JSON-LD. |
| Infra | `next.config.mjs`, `app/api/download-audio/route.ts` | CSP and download allowlist include `cdn.mp3quran.net`. |
| Docs | `README.md`, `docs/api.md`, `docs/project-overview.md`, `THIRD_PARTY_LICENSES.md` | Feature counts, routes, providers, attribution. |

## Architecture & Patterns

- The 494 KB catalogue is static data under `public/`, fetched once per session with a module-level promise cache, matching the durations pattern.
- A small generated index is imported by server code (metadata, sitemap) to avoid bundling the full catalogue.
- One global `AudioPlayer` serves both modes: it renders the constrained listen bar when a listen track exists, otherwise the existing per-ayah player. The listen context owns a single hidden `<audio>` so a play action can start media inside the user gesture.
- Starting either mode stops the other through the existing custom-event pattern (`quran:started`, `listen:stop`, `quran:stop`).
- Legacy ids are mapped explicitly rather than by fuzzy name matching.

## Data & API Changes

- New static catalogue: `/data/listenQuran/mp3quran-catalog.json` (296 editions).
- Generated index: `data/audio/mp3quran-index.json`.
- `/api/download-audio` now allows `cdn.mp3quran.net`.
- CSP `media-src`/`connect-src` add `cdn.mp3quran.net`.
- No storage migration: favourites store the edition id as `reciterId`.

## UI / UX Changes

- Filters are hidden when only one option exists (the API currently yields 18 and 5, so both render).
- Partial editions show `N of 114 surahs` instead of pretending completeness.
- Surah search filters by localized name or number.
- Player includes a favourite toggle with persisted state.
- New copy exists in both locales.
- Cards use a microphone icon, `rewaya (style)` in semibold, and "complete mushaf" / `N surahs`; the reciter page uses the read-quran surah-card treatment and hides the back button.
- The surah page keeps the earlier centred card, arrows, favourite, share, and searchable surah sidebar; playback happens in the global player.

## Testing

### Commands run

```bash
npm run typecheck
npm run check:ui
npm run check:copy
npx eslint <changed files>
npx playwright (ad-hoc smoke script)
```

### Results

| Check | Result |
|-------|--------|
| Typecheck | Pass |
| Lint | 0 errors |
| UI consistency | OK |
| Copy consistency | OK (629 keys) |
| Catalogue | 296 editions, 241 reciters, 18 rewayat, 5 styles, 83 partial |
| Pagination | 24 cards, page 1 of 9 for Hafs/Murattal |
| Playback | Audio plays from `cdn.mp3quran.net`, no media error |
| Download | `/api/download-audio` returns 200 `audio/mpeg` |
| Favourite | Persists across reload |
| Starring | Icon-only; starred list at top persists; same reciter starred twice with different rewaya/style |
| Legacy redirects | `ar.alafasy?surah=2` and `?surah=2` land on the mp3Quran edition/surah |
| SEO | Localized title, canonical, 2 hreflang alternates, `AudioObject` JSON-LD |
| Sitemap | 592 listen reciter URLs (296 × 2), no legacy ids |

### Gaps / not covered

- No automated unit test for the catalogue service or filters.
- The catalogue grid is client-rendered, so reciter links are not in the initial HTML.
- Playwright checks were ad hoc, not committed as specs.

## Risks & Rollback

- The 494 KB catalogue is fetched on first visit to Listen, then cached for a day.
- mp3Quran may change servers or surah lists; `npm run audio:mp3quran:apply` refreshes the catalogue and reports mismatches.
- The catalogue is client-side; a failed fetch shows an error message.
- Rollback: revert the Listen route files and restore the previous AlQuran Cloud player; the old duration data remains under `durations/alquran-cloud/`.

## Follow-ups

- [ ] Add unit tests for the catalogue service, filters, and legacy map.
- [ ] Consider server-rendering the first catalogue page for crawlable links.
- [ ] Add surah pages to the sitemap if crawl budget allows.
- [ ] Add a Listen change record link to the progress board entry.

## Agent Checklist

- [x] Read `docs/project-overview.md` and the relevant living guide.
- [x] Followed existing patterns or documented a deliberate deviation.
- [x] No user-facing string added outside `locales/`.
- [x] No raw colors added outside design tokens.
- [x] No direct `localStorage` access added outside the storage helper.
- [ ] Added/updated automated tests.
- [x] Ran the available checks.
- [x] Updated this document and the progress board in `docs/README.md`.

## Change Log

| Date | Author | Change |
|------|--------|--------|
| 2026-11-30 | OpenCode agent | Created |

## Related Links

- `data/audio/mp3quran-editions.template.csv`
- `public/data/listenQuran/mp3quran-catalog.json`
- `docs/api.md`
- `THIRD_PARTY_LICENSES.md`
