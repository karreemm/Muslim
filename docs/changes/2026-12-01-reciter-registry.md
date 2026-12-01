---
doc_type: change
title: "Reciter registry: one canonical name source for read, listen, and radio"
doc_id: "CHG-0020"
date: "2026-12-01"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: draft
scope: [read-quran, listen-quran, radio, i18n, data]
related_files:
  - data/audio/reciter-registry.json
  - scripts/audio/build-reciter-registry.mjs
  - lib/reciters/registry.ts
  - constants/recitersData.ts
  - lib/services/listenQuran/mp3quran.ts
  - app/[locale]/(pages)/listen-quran/ListenQuran.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/page.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/[surah]/page.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/layout.tsx
  - app/[locale]/(pages)/listen-quran/reciter/[id]/[surah]/layout.tsx
  - components/general/audio-player/ListenPlayer.tsx
  - components/general/audio-player/ReciterPickerList.tsx
  - app/[locale]/(pages)/radios/components/Radios.tsx
  - constants/radioStationsData.ts
  - tests/unit/reciterRegistry.test.ts
  - package.json
related_docs:
  - docs/changes/2026-11-30-everyayah-audio.md
  - docs/changes/2026-11-30-listen-quran-mp3quran.md
  - docs/changes/2026-12-01-radio-https-streams.md
---

# Reciter registry

## Progress

- [x] Canonical registry generated
- [x] Read, listen, and radio display wired to it
- [x] Radio stations linked to canonical reciter ids
- [x] Validation script and unit tests
- [x] Typecheck + lint pass
- [ ] Committed (awaiting manual test)

## Model

- **Person**: one canonical `id`, `nameAr`, `nameEn`, and aliases.
- **Edition**: provider-specific playback data (EveryAyah folder/bitrate/style, mp3Quran rewaya/style/server, radio URL/variant).
- **Provider source**: the original IDs stay unchanged for playback, favourites, and localStorage.

`data/audio/reciter-registry.json` is the single source for display names. Provider
names remain as aliases and fallback only.

## Coverage

- 244 canonical people.
- 241 mp3Quran reciters.
- 45 EveryAyah entries, including 3 EveryAyah-only reciters.
- 107 radio reciter stations.
- 0 unresolved radio mappings.

Examples:

| Mode | Before | After |
|---|---|---|
| Read | `Muhammad Siddiq Al-Minshawi (Murattal)` | same canonical base + style |
| Listen | provider spelling per edition | `Muhammad Siddiq Al-Minshawi` + rewaya/style |
| Radio | `Al-Minshawi (Murattal)` | `Muhammad Siddiq Al-Minshawi (Murattal)` |

Arabic uses the same base: `محمد صديق المنشاوي`, with the provider variant kept in
parentheses where it exists.

## Data flow

1. `npm run audio:reciters` reads EveryAyah names, the mp3Quran catalog, and the radio
   station data, then regenerates the registry.
2. `npm run check:reciters` fails if the committed registry is stale.
3. Runtime helpers in `lib/reciters/registry.ts` resolve by canonical id, EveryAyah id,
   or mp3Quran reciter id.
4. Read uses the canonical name plus EveryAyah style.
5. Listen uses the canonical base; rewaya/style stay separate.
6. Radio uses the canonical base plus its variant.
7. Favourites resolve their stored provider id to the canonical name at render time.
8. Every reciter/station list is sorted alphabetically with a locale-aware collator:
   read picker, listen catalog and starred section, listen player menu, radio
   categories, and radio favourites.

Search includes canonical names, aliases, provider names, and both languages.

## Verification

- Every mp3Quran reciter id resolves.
- Every EveryAyah id resolves.
- Every radio reciter station has a canonical `reciterId`.
- Canonical ids and names are unique.
- Read, listen, and radio render the same base name in Arabic and English.
- Read, listen, and radio lists are alphabetically sorted in both locales.
- Alias search works (`Al-Minshawi`, `المنشاوي`, old provider spellings).
- `npm run typecheck`, `npm run check:ui`, `npm run check:copy`,
  `npm run check:reciters`, unit tests, and ESLint pass.
