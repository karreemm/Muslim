---
doc_type: change
title: "Global audio player: one session, read/listen/radio sources"
doc_id: "CHG-0017"
date: "2026-11-30"
branch: "feat/quran-audio-modes"
commit: "pending"
author: "OpenCode agent"
status: draft
scope: [audio, read-quran, listen-quran, radio]
related_files:
  - context/audio/AudioSessionContext.tsx
  - context/features/QuranAudioContext.tsx
  - context/features/ListenAudioContext.tsx
  - context/features/RadioContext.tsx
  - components/general/audio-player/AudioPlayer.tsx
  - components/general/audio-player/ReadPlayer.tsx
  - components/general/audio-player/ListenPlayer.tsx
  - components/general/audio-player/RadioPlayerView.tsx
  - components/player/PlayerShell.tsx
  - components/player/PlayerProgress.tsx
  - components/player/PlayerInfo.tsx
  - components/player/PlayerMobileControls.tsx
  - components/player/PlayerSheet.tsx
  - components/layout/pageLayout.tsx
  - app/[locale]/layout.tsx
related_docs:
  - docs/changes/2026-11-30-listen-quran-mp3quran.md
---

# Global audio player

## Progress

- [x] Analysis complete
- [x] Session layer implemented
- [x] Listen and radio use the global player mount
- [x] Shared player primitives extracted (`PlayerProgress`, `PlayerInfo`, `PlayerIconButton`, `SkipIcon`)
- [x] One shell component for the remaining control logic
- [x] Typecheck + lint pass
- [ ] Committed (awaiting manual test)

## Summary

- One `<AudioPlayer />` selector chooses between three source modules: `ReadPlayer`, `ListenPlayer`, `RadioPlayerView`.
- A session context guarantees one source at a time.
- `components/player/` holds the shared layout: `PlayerShell` (container, info, centered transport, actions, mobile row), `PlayerProgress` (the exact read slider), `PlayerInfo` (title/subtitle/badge), `PlayerMobileControls` (close / prev-next or ±15 s / play / options in one fixed order), and `PlayerSheet` (the floating mobile sheet used by listen and radio).
- Listen and radio render through `PlayerShell`; the read module also renders through the same shell, passing its repeat/hifz banner into the `banner` slot, its slider handlers into `PlayerProgress`, and its transport/actions/mobile controls into the same slots.
- Listen mode is a constrained branch of the same player: no ayah prev/next, no repeat, no move-to-ayah, no share; it keeps seek, ±15 s, mute, speed, download, and reciter change.
- The listen reciter button opens the mp3Quran list with starred editions first; it is disabled on `/listen-quran/reciter/[id]/[surah]` and the close icon is hidden there.
- Radio uses the same bottom bar: play/pause, mute then a separator then close, station name with a "live broadcast" line, and the same decorative full progress bar at its end position with no time labels.
- Share is removed from every audio-player surface.
- Move-to-ayah now requires the active surah to be the surah on the current read page; it disappears on any other surah.
- Listen and radio use the same progress bar, info block, icon buttons, 15-second icons, action order, separators, and mobile action sheet as the read player; the read info block renders through the shared `PlayerInfo`.
- The mobile action sheet no longer duplicates transport actions: no mute for listen or radio, no close row for listen (the X already lives in the mobile transport), and radio has no three-dots menu at all.
- The shared sheet is portalled above page content and closes on any outside pointer-down, backdrop click, or Escape.

## Architecture

- `AudioSessionProvider` holds the active source and a stop registry. `claim(source)` stops the other sources before starting.
- Progress-bar seeks publish the target ayah index together with the reader scroll trigger. The reader no longer waits on a fixed timeout and reads the previously published ayah when the main thread is busy after a far seek.
- Playback engines stay intact: the read engine remains `useAudioPlayer`, listen owns one hidden `<audio>`, radio owns its own element.
- The player wrapper selects a mode from `listenTrack` / `currentStation` / read state, so the UI cannot render two bars at once.
- Removed `RadioPlayer`; radio controls live in the shared bar.

## Edge cases

| Case | Behaviour |
|---|---|
| Open a listen surah route | Claims listen, stops read/radio, starts that recitation |
| Leave the listen surah route | Listen keeps playing; close appears; reciter menu enabled |
| Start read playback | Stops listen/radio and shows the per-ayah player |
| Start radio | Stops read/listen and shows the radio bar |
| Read player on another surah page | Move-to-ayah hidden |
| Listen route | Reciter change disabled, close hidden |
| Seek to a far ayah | Audio and reader both use the seek's explicit ayah index; the reader lands on the playing ayah even under CPU load |

## Testing

Commands: `npm run typecheck`, `npm run check:ui`, `npm run check:copy`, focused Playwright checks.

Verified: listen bar without close/share on its route, reciter disabled, speed cycles 1x → 1.25x, close separated by a divider off-route, read bar appears after playing a surah with the repeat banner in the shell slot, move-to-ayah present on surah 1 and absent after navigating to surah 2, radio bar with station name plus "live broadcast" and a full-width static slider with no time labels, radio mobile has no options menu, mobile listen sheet opens without close/mute and closes when clicking outside, and the read info block renders through the shared component. Far progress-bar seeks were rechecked with CPU throttling: the audio, highlight, and reader scroll all land on the same ayah.

## Follow-ups

- [ ] Add unit tests for `claim`/stop ordering and capability visibility.
- [ ] Update the Listen change record once the shell extraction lands.
