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
}

/** Matches the fixed navbar height used by the reader scroll offsets. */
const HEADER_HEIGHT = 64;
/** Breathing room between the reading controls and the target ayah. */
const HEADER_GAP = 16;
/** Keep the cover up long enough for the surrounding pages to mount. */
const MIN_SETTLE_MS = 700;
const FONT_WAIT_MS = 1500;
const MAX_SETTLE_MS = 5000;
const TICK_MS = 100;
const STABLE_TICKS = 3;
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
export function useQuranSeek({ target, pending = false }: UseQuranSeekOptions) {
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const targetKey = target?.key ?? null;
  const settled = targetKey !== null && settledKey === targetKey;
  const holding = !settled && (pending || targetKey !== null);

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
    let fontsSettled = false;
    let locatedAt = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const ayahId = `ayah-${ayahNumber}-${surahNumber}`;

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
        if (Date.now() - locatedAt >= MAX_SETTLE_MS) {
          finish();
          return;
        }
        retries = 0;
        later(locate, LOCATE_INTERVAL_MS);
        return;
      }

      if (Math.abs(delta) < 1) {
        stableTicks += 1;
      } else {
        stableTicks = 0;
        window.scrollBy({ top: delta, behavior: "auto" });
      }

      const elapsed = Date.now() - locatedAt;
      if (elapsed >= MAX_SETTLE_MS) {
        finish();
        return;
      }
      if (
        fontsSettled &&
        elapsed >= MIN_SETTLE_MS &&
        stableTicks >= STABLE_TICKS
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
      }, FONT_WAIT_MS);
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
  }, [targetKey, page, surahNumber, ayahNumber]);

  return settled;
}
