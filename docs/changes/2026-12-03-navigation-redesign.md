---
doc_type: change
title: "Navigation redesign: mobile bottom bar and mobile-only More page"
doc_id: "CHG-0000"
date: "2026-12-03"
branch: "feat/navbar-enhancements"
commit: ""
author: "OpenCode"
status: review
scope: [navigation, mobile, desktop, storage, search, i18n]
related_files:
  - constants/navigation.ts
  - lib/bottomNav.ts
  - lib/navigationCookie.ts
  - context/navigation/BottomNavContext.tsx
  - components/layout/navigation/BottomNav.tsx
  - components/layout/navigation/BarEditor.tsx
  - components/layout/navigation/SettingsContent.tsx
  - components/layout/navigation/SettingsMenu.tsx
  - components/layout/navbar/Navbar.tsx
  - components/layout/navbar/NavDropdown.tsx
  - components/ui/BottomSheet.tsx
  - app/[locale]/(pages)/more/MorePage.tsx
  - app/[locale]/(pages)/search-ayah/SearchAyah.tsx
  - hooks/searchAyah/useSearchAyah.ts
  - proxy.ts
related_docs:
  - project-overview.md
  - ui-ux-guidelines.md
  - testing.md
---

# Navigation redesign: mobile bottom bar and mobile-only More page

## At a glance

| Field | Value |
|---|---|
| Date | 2026-12-03 |
| Branch | `feat/navbar-enhancements` |
| Commit | pending |
| Scope | navigation, mobile bottom bar, More page, search URL, storage, proxy guard |
| Status | `review` |

## Progress

- [x] Analysis complete
- [x] Implementation complete
- [x] Tests added/updated
- [x] Typecheck + lint pass
- [x] Docs updated
- [x] Verified on a running build
- [ ] Ready for review

## Summary

- Added a shared destination registry used by the desktop menu, mobile bar, More page, and saved shortcuts.
- Added a mobile bottom bar with a fixed More tab, 2–4 configurable destinations, drag reordering, restore-default, and `bottomNav:v1` persistence.
- Added `/more` with the same search card as `/search-ayah` (including the exact-phrase checkbox), all non-bar destinations in one three-column grid, and the three saved destinations as the last row.
- Kept the desktop navbar in its original layout, with the Tools menu expanded to two columns. The top navbar is not rendered on mobile.
- Added `IconQuranStand` and used it for Quran destinations throughout the app.
- `/more` is mobile-only. The client records whether the bottom bar is available in the `bottom_nav` cookie and `proxy.ts` redirects other requests to the locale home. A client guard covers client-side navigation.
- Hadith book and chapter routes use the same sticky search bar as Quran/listen/radio. Chapter search auto-detects numeric input and otherwise searches content, replacing the manual number/content control.
- All search surfaces normalize Arabic letters consistently (diacritics, alef/hamza forms, ta marbuta, alef maqsura) before matching. Server-backed hadith content search only removes diacritics and unifies alef/hamza so the upstream API's own matching is not broken.
- Settings sheets now separate sections visually, show the active theme icon, and custom color is a full-width hue line without a numeric value.
- Sheets dismiss on backdrop pointerdown and swallow the matching click, so a backdrop click never activates a route behind the sheet. Edit-sheet validation messages reset when reopened.
- The home installation card now matches the full width of the surrounding cards and is hidden when the PWA is running installed (standalone/fullscreen/minimal-ui or iOS standalone).
- Secondary sticky bars (Quran index/reader, listen, radio, reading progress) sit at the top on mobile because the main navbar no longer reserves 64px there. Reader detail titles now use the shared `type-page` size.
- Mobile-only secondary bars use a 40px first-content offset so home/prayer cards, More search, listen/Quran search bars, and reader controls start at the same height without a navbar. From `lg` up the bars return to their original compact `py-4` spacing under the fixed main navbar.
- Installed PWA system bars now use the active theme background instead of the old static gold. Theme/palette choices are mirrored to cookies, a runtime `theme-color` meta updates immediately, and `/manifest.webmanifest` is a dynamic route that returns the current background as both `theme_color` and `background_color`.
- Prayer times keeps its header and quote visible while loading, replacing only the next-prayer card and prayer grid with skeletons.
- The existing mp3quran catalog now carries a verified duration override for archive Minshawi surah 1, corrected from its bad 1777s header to its real ~51.3s. The listen player uses the corrected duration for the slider and seek/skip bounds.

## Context / Problem

The previous navigation exposed a desktop-style hamburger menu on mobile, mixed theme/palette/language controls with route shortcuts, and had no compact mobile navigation. Search links could not deep-link with a query, and `/more` would have been a dead end on desktop where the bottom bar is not available.

## Scope

### In scope

- Shared destination ids, labels, icons, groups, active matching, and defaults.
- Desktop navbar restoration with a two-column Tools menu.
- Mobile bottom bar, bar editor, settings panel, and More page.
- Search query and exact-phrase URL parameters.
- Bottom-bar persistence and hydration-safe reading.
- Mobile-only access control for `/more`.
- Tests, docs, and copy for both locales.

### Out of scope

- New settings routes.
- Changes to existing route paths.
- Changes to the audio player transport behavior.
- A server-side viewport API (the cookie is the server-visible signal).

## Changes

| Area | File(s) | What changed / why |
|---|---|---|
| Shared config | `constants/navigation.ts` | Single destination registry, icons, groups, defaults, active matching. |
| Storage | `lib/bottomNav.ts`, `lib/storage.ts` | Sanitize unknown/duplicate ids, enforce Home, 4-item cap, 2-item minimum, `bottomNav:v1`. |
| State | `context/navigation/BottomNavContext.tsx` | Hydration-safe bar state, immediate persistence, cross-tab sync. |
| Mobile bar | `components/layout/navigation/BottomNav.tsx` | Fixed 48px+ targets, safe-area padding, active state, fixed More tab, cookie signal. |
| Bar editor | `BarEditor.tsx` | Remove/add, drag reorder, restore default, limit messages, Home locked, More locked. |
| More page | `app/[locale]/(pages)/more/*` | Search card, ungrouped destination grid, saved last row, edit/settings rows. |
| Settings | `SettingsContent.tsx`, `SettingsMenu.tsx` | Theme, palette, language, separators, active theme icon, full-width hue slider. |
| Sheets | `components/ui/BottomSheet.tsx` | Mobile bottom sheet/desktop modal, Escape, backdrop-only dismissal, no click-through. |
| Desktop navbar | `components/layout/navbar/*` | Original layout restored; Tools menu two columns; no mobile hamburger. |
| Search | `SearchAyah.tsx`, `useSearchAyah.ts`, `utils/searchQuran.ts`, `utils/helpers.ts` | Normalized Arabic matching, `q` + `wholeWord` URL params, auto-search on load/reload, form submit. |
| Hadith search | `SearchNavbar.tsx`, hadith book/chapter pages, `useBookChapters.ts`, `useChapterHadiths.ts` | Shared sticky search bar; auto numeric/content detection; normalized local chapter filtering. |
| Icon | `components/icons/IconQuranStand.tsx` | Custom Quran-stand icon used by Quran UI surfaces. |
| Home install card | `app/[locale]/(pages)/home/components/InstallFlowSection.tsx` | Full-width card; hidden in an installed app; reacts to `appinstalled`. |
| Secondary bars | `hooks/general/useMainNavbarOffset.ts`, `app/globals.css`, reader controls | Sticky bars use a 0px offset on mobile and 64px on desktop. |
| Reader title | `QuranReadingControls.tsx` | Uses `type-page` to match the shared page-title scale. |
| PWA chrome | `app/manifest.webmanifest/route.ts`, `lib/manifest.ts`, `lib/themeCookies.ts`, `utils/themeColor.ts`, `ThemeColorSync.tsx` | System bars follow the active theme/palette instead of static gold. |
| Prayer loading | `PrayTimes.tsx`, `prayer-times/loading.tsx`, `PrayerTimesSkeletons.tsx` | Header/quote stay; next prayer and grid use skeletons until loading finishes. |
| Audio duration | `public/data/listenQuran/mp3quran-catalog.json`, `ListenAudioContext.tsx` | Corrects broken MP3 duration headers without extra network requests. |
| Proxy | `proxy.ts`, `lib/navigationCookie.ts` | Redirect `/more` unless the mobile bottom-bar cookie is present. |

## Architecture & Patterns

- All navigation data comes from `constants/navigation.ts`; labels and icon choices cannot drift between the bar and the More page.
- `BottomNavContext` is mounted in `PageLayout`, so the bar and More page share the same state.
- The proxy remains the Next.js 16 middleware file (`proxy.ts`); `middleware.ts` is deprecated.
- The client writes `bottom_nav=1|0` from a media query. The proxy uses the cookie as its server-visible signal; More also redirects client-side when the desktop breakpoint matches.

## Data & API Changes

- New storage key: `bottomNav:v1` (array of destination ids).
- New cookies: `bottom_nav` (`1` mobile, `0` desktop), `ui_theme`, `ui_palette`, and `ui_palette_hue`; all one year, `SameSite=Lax`.
- `/manifest.webmanifest` is now a dynamic route whose `theme_color` and `background_color` follow the saved visual preferences.
- New URL parameters for `/search-ayah`: `q` and `wholeWord`.
- New route: `/more` (noIndex, not in the sitemap).

## UI / UX Changes

- Mobile: no top navbar. Bottom bar shows the selected destinations plus More.
- Desktop: original navbar layout restored, with a two-column Tools menu.
- More page has no visible header; it starts with the search card. The `h1` is screen-reader only.
- All non-bar destinations are in one three-column grid, with the three saved destinations as a separate final row.
- Settings sections have dividers; the theme heading icon follows the selected theme.
- Edit sheet has no subtitle or `4 of 4` badge; Home and More are locked; validation clears on reopen.

## Testing

### Commands run

```bash
npm run typecheck
npm run lint
npm run check:ui
npm run check:copy
npm run build
npm run test
npx playwright test tests/e2e/navigation.spec.ts --project=chromium
npx playwright test tests/e2e/keyboard.spec.ts tests/e2e/theme.spec.ts tests/e2e/i18n.spec.ts tests/e2e/a11y.spec.ts --project=chromium
npx playwright test tests/e2e/smoke.spec.ts tests/e2e/links.spec.ts --project=chromium
```

### Results

| Check | Result |
|---|---|
| Typecheck | pass |
| Lint | pass (warnings only, existing) |
| Unit/Integration | 196 pass |
| Build | pass |
| E2E (navigation + affected suites) | pass |

### Gaps / not covered

- Physical-device safe-area and touch-drag behavior.
- Desktop-to-mobile resize cookie timing is covered by the client guard, not a device test.
- The base branch has pre-existing reader title-size E2E failures unrelated to this change.

## Risks & Rollback

- A stale/missing `bottom_nav` cookie redirects `/more` to home; the bar sets it on every viewport change.
- Bar state is validated on read, so malformed or legacy data cannot crash the layout.
- Rolling back requires removing the bar/More route and the proxy guard; existing routes are unchanged.

## Follow-ups

- [ ] Run on a physical iOS/Android device for safe-area and drag behavior.
- [ ] Consider extracting the shared search card if `/more` and `/search-ayah` diverge.

## Agent Checklist

- [x] Read `docs/project-overview.md` and the relevant living guide.
- [x] Followed existing patterns or documented a deliberate deviation.
- [x] No user-facing string added outside `locales/`.
- [x] No raw colors added outside design tokens (palette swatches reuse the existing exception).
- [x] No direct `localStorage` access added outside the storage helper.
- [x] Added/updated tests for the changed behavior.
- [x] Ran `npm run check`.
- [x] Updated this document and the progress board in `docs/README.md`.

## Change Log

| Date | Author | Change |
|---|---|---|
| 2026-12-03 | OpenCode | Created |

## Related Links

- [Project overview](../project-overview.md)
- [UI/UX guidelines](../ui-ux-guidelines.md)
- [Testing](../testing.md)
