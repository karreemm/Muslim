"use client";

import { useEffect, useState } from "react";
import { holdAppLoader } from "@/lib/loading";

export interface QuranSeekLocation {
  page: number;
  surahNumber: number;
  ayahNumber: number;
  key: string;
}

interface UseQuranSeekOptions {
  target: QuranSeekLocation | null;
  /**
   * True while a deep link is known but the layout index is still loading.
   * Keeps the loading cover up so the first page frame is never flashed.
   */
  pending?: boolean;
  /**
   * Whether to keep the app loading cover up while settling. Audio-player
   * seeks pass false so playback never covers the reader.
   */
  hold?: boolean;
}

/** Matches the fixed navbar height used by the reader scroll offsets. */
const HEADER_HEIGHT = 64;
/** Breathing room between the reading controls and the target ayah. */
const HEADER_GAP = 16;
/** Keep the cover up long enough for the surrounding pages to mount. */
const MIN_SETTLE_MS = 500;
const FONT_WAIT_MS = 1500;
const MAX_SETTLE_MS = 8000;
const TICK_MS = 100;
const STABLE_TICKS = 3;
/** Stay aligned this long after the last movement before revealing the page. */
const STABLE_GRACE_MS = 600;
const LOCATE_INTERVAL_MS = 50;
const MAX_LOCATE_TRIES = 80;

function seekTopOffset() {
  const controls = document.querySelector<HTMLElement>(
    "[data-quran-reading-controls]",
  );
  if (controls) {
    // Use the sticky offset the controls are settling into rather than their
    // current rect: the navbar hide animation moves them by 64px for 300ms,
    // and aligning mid-transition would leave a permanent offset.
    const stickyTop = Number.parseFloat(controls.style.top) || 0;
    return stickyTop + controls.offsetHeight + HEADER_GAP;
  }

  const controlsHeight =
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--quran-reading-controls-height",
      ),
    ) || 0;
  return HEADER_HEIGHT + controlsHeight + HEADER_GAP;
}

function ayahOffset(ayahId: string): number | null {
  const element = document.getElementById(ayahId);
  if (!element) return null;
  return element.getBoundingClientRect().top - seekTopOffset();
}

/**
 * Drives a reader seek to a deep-linked or audio-selected ayah.
 *
 * The existing themed app cover is held until the ayah is aligned at the top
 * of the content viewport and has stayed there while the page font and the
 * surrounding page heights settle. That hides every intermediate scroll and
 * placeholder frame, so only the settled page is ever revealed.
 */
export function useQuranSeek({
  target,
  pending = false,
  hold = true,
}: UseQuranSeekOptions) {
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const targetKey = target?.key ?? null;
  const settled = targetKey !== null && settledKey === targetKey;
  const holding = hold && !settled && (pending || targetKey !== null);

  useEffect(() => {
    if (!holding) return;
    return holdAppLoader();
  }, [holding]);

  const page = target?.page;
  const surahNumber = target?.surahNumber;
  const ayahNumber = target?.ayahNumber;

  useEffect(() => {
    if (
      targetKey === null ||
      page === undefined ||
      surahNumber === undefined ||
      ayahNumber === undefined
    ) {
      return;
    }

    let cancelled = false;
    let finished = false;
    let retries = 0;
    let stableTicks = 0;
    let stableSince = 0;
    let fontsSettled = false;
    let locatedAt = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const ayahId = `ayah-${ayahNumber}-${surahNumber}`;

    // Audio seeks have no cover to hide behind, so settle quickly; deep links
    // keep the stricter window that lets the page heights fully stabilise.
    const minSettle = hold ? MIN_SETTLE_MS : 150;
    const maxSettle = hold ? MAX_SETTLE_MS : 3000;
    const stableGrace = hold ? STABLE_GRACE_MS : 200;
    const stableTicksNeeded = hold ? STABLE_TICKS : 2;
    const fontWait = hold ? FONT_WAIT_MS : 800;

    const later = (callback: () => void, delay: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
    };

    const finish = () => {
      if (cancelled || finished) return;
      finished = true;

      // A last correction covers a reflow that landed on the final tick.
      const delta = ayahOffset(ayahId);
      if (delta !== null && Math.abs(delta) >= 1) {
        window.scrollBy({ top: delta, behavior: "auto" });
      }
      setSettledKey(targetKey);
    };

    const settle = () => {
      if (cancelled || finished) return;

      const delta = ayahOffset(ayahId);
      if (delta === null) {
        // The page remounted between ticks; locate it again.
        if (Date.now() - locatedAt >= maxSettle) {
          finish();
          return;
        }
        retries = 0;
        later(locate, LOCATE_INTERVAL_MS);
        return;
      }

      if (Math.abs(delta) < 1) {
        stableTicks += 1;
        if (stableTicks >= stableTicksNeeded && stableSince === 0) {
          stableSince = Date.now();
        }
      } else {
        stableTicks = 0;
        stableSince = 0;
        window.scrollBy({ top: delta, behavior: "auto" });
      }

      const elapsed = Date.now() - locatedAt;
      if (elapsed >= maxSettle) {
        finish();
        return;
      }
      if (
        fontsSettled &&
        elapsed >= minSettle &&
        stableSince > 0 &&
        Date.now() - stableSince >= stableGrace
      ) {
        finish();
        return;
      }
      later(settle, TICK_MS);
    };

    const locate = () => {
      if (cancelled || finished) return;
      if (ayahOffset(ayahId) === null) {
        if (retries >= MAX_LOCATE_TRIES) {
          finish();
          return;
        }
        retries += 1;
        later(locate, LOCATE_INTERVAL_MS);
        return;
      }

      locatedAt = Date.now();
      // The target page is on screen, so its font request is already in
      // flight. Wait for it, but never hold the cover forever.
      void (document.fonts?.ready ?? Promise.resolve()).then(() => {
        fontsSettled = true;
      });
      later(() => {
        fontsSettled = true;
      }, fontWait);
      settle();
    };

    document
      .getElementById(`page-${page}`)
      ?.scrollIntoView({ behavior: "auto", block: "start" });
    later(locate, 60);

    return () => {
      cancelled = true;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, [targetKey, page, surahNumber, ayahNumber, hold]);

  return settled;
}
