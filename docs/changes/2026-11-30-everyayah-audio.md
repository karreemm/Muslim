---
doc_type: change
title: "EveryAyah per-ayah audio and the 45-reciter catalogue"
doc_id: "CHG-0015"
date: "2026-11-30"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: review
scope: [audio, read-quran, listen-quran, data, docs]
related_files:
  - constants/recitersData.ts
  - lib/services/listenQuran/GetSurah.ts
  - hooks/listenQuran/useAudioPlayer.ts
  - components/general/audio-player/ReciterPickerList.tsx
  - components/general/audio-player/AudioPlayerReciterDropdown.tsx
  - components/general/audio-player/AudioPlayerMobileSheet.tsx
  - app/api/proxy/route.ts
  - app/api/download-audio/route.ts
  - next.config.mjs
  - locales/en/listenQuran.json
  - locales/ar/listenQuran.json
  - data/audio/everyayah-catalog.json
  - data/audio/everyayah-names.json
  - public/data/listenQuran/durations/everyayah/
related_docs:
  - docs/api.md
  - docs/project-overview.md
  - THIRD_PARTY_LICENSES.md
---

# EveryAyah per-ayah audio and the 45-reciter catalogue

## Progress

- [x] Analysis complete
- [x] Implementation complete
- [ ] Tests added/updated
- [x] Typecheck + lint pass
- [x] Docs updated
- [x] Verified on a running build
- [x] Ready for review

## Summary

- Read and Listen ayah audio now come from EveryAyah (`https://www.everyayah.com/data/<folder>/<SSS><AAA>.mp3`) instead of AlQuran Cloud / Islamic Network.
- The reciter catalogue grows from 14 to 45 verified EveryAyah reciters, built from the committed catalogue and name files.
- The player picker is searchable in Arabic and English, shows one name in the active language, and keeps the existing `preferredReciter` storage key.
- Per-ayah durations load from the verified EveryAyah data (280,620 ayahs with byte sizes and 4 KB checksums).
- Download proxy, download host allowlist, and CSP were updated for the new host.

## Context / Problem

- Ayah audio was fetched from `api.alquran.cloud` and rewritten to `cdn.islamic.network`, so playback depended on two third parties and only the 14 editions listed in `constants/recitersData.ts`.
- Per-ayah durations for those 14 reciters were generated from the old provider and did not cover the wider catalogue.
- The reciter picker was a non-searchable list of 14 names; a 45-entry list would be unusable without filtering.
- `everyayah.com` was not in the CSP, the `/api/proxy` URL builder, or the `/api/download-audio` allowlist, so the prepared data could not be used.

## Scope

### In scope

- Provider switch for per-ayah playback and downloads.
- Reciter catalogue, naming, and searchable picker.
- Duration loading from `durations/everyayah/`.
- CSP, proxy, and download allowlist updates.
- README, API, overview, and third-party documentation.

### Out of scope

- The mp3Quran full-surah Listen experience and its new routes (next phase).
- A dedicated per-ayah download button.
- Full-file hashing for source verification (current check is size + first 4 KB).

## Changes

| Area | File(s) | What changed / why |
|------|---------|--------------------|
| Catalogue | `constants/recitersData.ts` | Built from `data/audio/everyayah-catalog.json` + `everyayah-names.json`; 45 reciters with Arabic/English names, style, folder, bitrate. Legacy `ar.*` ids preserved. |
| Audio URLs | `lib/services/listenQuran/GetSurah.ts` | `fetchSurahByNumber` now builds the ayah list locally with EveryAyah URLs; no audio request to AlQuran Cloud. |
| Durations | `hooks/listenQuran/useAudioPlayer.ts` | Loads `/data/listenQuran/durations/everyayah/<id>.json`. |
| Picker | `components/general/audio-player/ReciterPickerList.tsx` | New shared AR/EN search list; Arabic diacritics ignored; one name in the active language. |
| Picker UI | `AudioPlayerReciterDropdown.tsx`, `AudioPlayerMobileSheet.tsx` | Use the shared picker; selection still writes `preferredReciter`. |
| Download proxy | `app/api/proxy/route.ts` | Fetches EveryAyah files; validates the reciter against the new catalogue; maps absolute ayah numbers when no surah is given. |
| Download zip | `app/api/download-audio/route.ts` | Allows `www.everyayah.com`. |
| CSP | `next.config.mjs` | Adds `https://www.everyayah.com` to `media-src` and `connect-src`. |
| Copy | `locales/{en,ar}/listenQuran.json` | Adds `searchReciter` and `noReciters`. |
| Docs | `README.md`, `docs/api.md`, `docs/project-overview.md`, `THIRD_PARTY_LICENSES.md` | Reciter count, provider tables, external services, and EveryAyah attribution. |

## Architecture & Patterns

- The catalogue is read from committed JSON at build time, matching the existing pattern for `surahNames`; no runtime catalogue request.
- Ayah URLs are generated deterministically from the folder and the `SSSAAA` file name, so the provider is a pure function and easy to test.
- Duration loading keeps the existing module-level promise cache keyed by reciter id.
- `preferSmallerAyahAudio` remains in place for backwards compatibility; it is a no-op for EveryAyah URLs because the bitrate is already chosen in the catalogue.
- Legacy reciter ids and the `preferredReciter` key are unchanged, so existing user selections keep working.

## Data & API Changes

- New URL template: `https://www.everyayah.com/data/<folder>/<SSS><AAA>.mp3`.
- `/api/proxy` now reads from EveryAyah and accepts the same query parameters.
- `/api/download-audio` allows one more host; the 300-URL cap is unchanged.
- CSP adds one origin to `media-src` and `connect-src`.
- No storage migration: `preferredReciter` values remain valid.

## UI / UX Changes

- The picker has a search field; typing filters by either language.
- Rows show the name in the current language only, without a bitrate badge, and wrap instead of truncating.
- Selection styling, radio indicator, and mobile sheet behavior are unchanged.
- New copy exists in both locales.

## Testing

### Commands run

```bash
npm run typecheck
npx eslint <changed files>
npx vitest run tests/unit/audioSource.test.ts tests/unit/locales.test.ts tests/integration/download-audio.test.ts
npx prettier --check README.md THIRD_PARTY_LICENSES.md docs/api.md docs/project-overview.md
```

### Results

| Check | Result |
|-------|--------|
| Typecheck | Pass |
| Lint | Pass (0 errors; pre-existing warnings only) |
| Unit/Integration | 26 tests pass |
| E2E | Not run |
| Manual smoke | Read page ayah playback, picker search, reciter switching, slider, ±15 s, download, reload persistence |

### Gaps / not covered

- No automated test for the new URL builder or picker filtering.
- E2E audio flow (`quran-seek.spec.ts`) was not run against the new provider.

## Risks & Rollback

- EveryAyah availability: the bare `everyayah.com` host refused connections during data generation, so the app uses `www.everyayah.com`. If the host changes, playback fails until the constant is updated.
- Timing drift: durations were generated from the current source and verified (0 changes across 280,620 ayahs). `npm run audio:everyayah:verify` detects future changes.
- First play per reciter downloads ~280 KB of duration JSON, then it is cached.
- Rollback: revert this commit; the AlQuran Cloud duration files remain under `durations/alquran-cloud/` and the previous provider code is restored.

## Follow-ups

- [ ] Build the mp3Quran full-surah Listen mode and its routes.
- [ ] Add an automated test for `buildEveryayahAyahUrl` and picker filtering.
- [ ] Add the verification script to CI.
- [ ] Add a per-ayah download action.

## Agent Checklist

- [x] Read `docs/project-overview.md` and the relevant living guide.
- [x] Followed existing patterns or documented a deliberate deviation.
- [x] No user-facing string added outside `locales/`.
- [x] No raw colors added outside design tokens.
- [x] No direct `localStorage` access added outside the storage helper.
- [ ] Added/updated tests for the changed behavior.
- [x] Ran the available checks.
- [x] Updated this document and the progress board in `docs/README.md`.

## Change Log

| Date | Author | Change |
|------|--------|--------|
| 2026-11-30 | OpenCode agent | Created |

## Related Links

- `public/data/listenQuran/durations/everyayah/manifest.json`
- `docs/api.md` — external services
- `THIRD_PARTY_LICENSES.md` — EveryAyah attribution
