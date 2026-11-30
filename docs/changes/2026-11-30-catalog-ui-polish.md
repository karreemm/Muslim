---
doc_type: change
title: "Catalog UI polish: localized read count, radio navbar and favorites, bilingual surah search"
doc_id: "CHG-0018"
date: "2026-11-30"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: draft
scope: [read-quran, listen-quran, radio, i18n]
related_files:
  - app/[locale]/(pages)/read-quran/ReadQuran.tsx
  - app/[locale]/(pages)/listen-quran/components/Sidebar.tsx
  - app/[locale]/(pages)/radios/components/Radios.tsx
  - components/listen/ListenNavbar.tsx
  - components/listen/FilterDropdown.tsx
  - utils/helpers.ts
  - tests/unit/helpers.test.ts
  - locales/ar/readQuran.json
  - locales/en/readQuran.json
  - locales/ar/seo.json
  - locales/en/seo.json
related_docs:
  - docs/changes/2026-11-30-listen-quran-mp3quran.md
  - docs/changes/2026-11-30-global-audio-player.md
---

# Catalog UI polish

## Progress

- [x] Analysis complete
- [x] Implementation complete
- [x] Typecheck + lint pass
- [x] Verified on a running build
- [ ] Committed (awaiting manual test)

## Summary

- Read Quran count now uses translation keys with a numeric parameter, so Arabic shows
  `١١٤ سورة` (localized digits and singular noun) and English shows `114 surahs`.
  The same applies to the Juz tab.
- Listen filters render their labels next to the select instead of above it, on all
  breakpoints; filter columns widen so selected values do not clip.
- The radio page now uses the same sticky search navbar as Listen Quran, and shows a
  `Favorites` section at the top when at least one station is starred. Station cards are
  extracted into a shared `StationCard` so the favorites and category grids stay identical.
- The redundant favorites-only toggle was removed; the favorites section covers that use case.
- The Listen surah sidebar search is bilingual and forgiving: English and Arabic names are
  both searched, with diacritics, alef/hamza variants, and punctuation normalized, so
  `al kahf`, `al-kahf`, `الكهف`, and `كهف` all match.
- The Read Quran search now uses the same shared `matchesSearchTokens` helper for both
  surahs and juzs, so either language matches regardless of the active UI language.
- The home SEO title is now `Muslim - for all muslims` in English and
  `مسلم - لجميع المسلمين` in Arabic. Subpage titles keep the `Page | Muslim` template.

## Verification

- Arabic read page shows `١١٤ سورة`; English shows `114 surahs`.
- Sidebar search `kahf` in Arabic and `الكهف` in English both find Al-Kahf; `al kahf`
  also matches despite the hyphen. Read Quran search behaves the same for surahs and juzs.
- Home metadata title is `Muslim - for all muslims` / `مسلم - لجميع المسلمين`, while
  subpages still render `Page | Muslim`.
- Radio page: sticky search navbar, favorites section appears after starring, category
  cards stay in sync, and search still filters categories.
- No horizontal overflow at 320/390/768/1024/1440 px; filter values do not truncate.
- `npm run typecheck`, `npm run check:ui`, `npm run check:copy`, ESLint (0 errors), and
  locale/i18n unit tests pass.
