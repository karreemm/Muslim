"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { holdAppLoader } from "@/lib/loading";
import { getReaderViewport } from "@/lib/quranLayout/readerViewport";

export interface QuranSeekLocation {
  page: number;
  /** Omitted for a page-only seek (khatma resume without an ayah anchor). */
  surahNumber?: number;
  ayahNumber?: number;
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
  /**
   * Gently scroll to the ayah instead of forcing it to the top. Player
   * next/previous use this so consecutive ayahs don't jump or reflow.
   */
  smooth?: boolean;
  /** Smooth seeks still align to the reading top instead of no-op. */
  alignToTop?: boolean;
  /**
   * Use the longer, stability-focused settle window without showing the cover.
   * Used when a layout change reflows the pages but no loading cover is wanted.
   */
  strict?: boolean;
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
/** Keep the custom glide short even when the target is many pages away. */
const SMOOTH_MAX_MS = 4_000;
/** Hold the target steady while neighbouring pages finish mounting. */
const SMOOTH_STABLE_MS = 1_200;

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
  smooth = false,
  alignToTop = false,
  strict = false,
}: UseQuranSeekOptions) {
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const targetKey = target?.key ?? null;
  const settled = targetKey !== null && settledKey === targetKey;
  const holding = hold && !settled && (pending || targetKey !== null);

  // Hold synchronously before paint so the first deep-linked reader frame is
  // never visible outside the cover, including after a client navigation.
  useLayoutEffect(() => {
    if (!holding) return;
    return holdAppLoader();
  }, [holding]);

  const page = target?.page;
  const surahNumber = target?.surahNumber;
  const ayahNumber = target?.ayahNumber;

  useEffect(() => {
    if (targetKey === null || page === undefined) {
      return;
    }

    const targetId =
      surahNumber !== undefined && ayahNumber !== undefined
        ? `ayah-${ayahNumber}-${surahNumber}`
        : `page-${page}`;

    if (smooth) {
      // Next/previous and player seeks should not remount or jump the page.
      // Start with a native smooth glide, then hold the target in place while
      // the pages above finish mounting and their real heights settle.
      let cancelled = false;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;
      let pollTimer: ReturnType<typeof setTimeout> | null = null;
      let frame: number | null = null;
      let finished = false;
      const startedAt = performance.now();
      let lastScrollY = window.scrollY;
      let lastScrollAt = startedAt;

      // Release the mount hold immediately; the target page and its row are
      // force-mounted, and neighbours may mount while the glide runs.
      setSettledKey(targetKey);

      const onUserScrollIntent = () => finish();
      const finish = () => {
        if (finished) return;
        finished = true;
        cancelled = true;
        if (retryTimer !== null) clearTimeout(retryTimer);
        if (pollTimer !== null) clearTimeout(pollTimer);
        if (frame !== null) cancelAnimationFrame(frame);
        window.removeEventListener("wheel", onUserScrollIntent);
        window.removeEventListener("touchstart", onUserScrollIntent);
      };

      const stabilizeUntil = startedAt + SMOOTH_MAX_MS + SMOOTH_STABLE_MS;
      let stableSince = 0;

      const stabilize = () => {
        if (cancelled) return;

        const element = document.getElementById(targetId);
        if (!element) {
          if (performance.now() >= stabilizeUntil) {
            finish();
            return;
          }
          pollTimer = setTimeout(stabilize, LOCATE_INTERVAL_MS);
          return;
        }

        const { top: readingTop, bottom: readingBottom } = getReaderViewport();
        const rect = element.getBoundingClientRect();
        const delta = rect.top - readingTop;
        const visible = rect.top >= readingTop && rect.bottom <= readingBottom;

        if (visible && Math.abs(delta) <= 4) {
          if (stableSince === 0) stableSince = performance.now();
          if (performance.now() - stableSince >= SMOOTH_STABLE_MS) {
            finish();
            return;
          }
        } else {
          stableSince = 0;
          // The glide itself is smooth; keep the settle corrections immediate
          // so overlapping smooth animations cannot make the ayah oscillate.
          window.scrollBy({ top: delta, behavior: "auto" });
        }

        if (performance.now() >= stabilizeUntil) {
          const finalRect = element.getBoundingClientRect();
          const finalTop = getReaderViewport().top;
          const finalDelta = finalRect.top - finalTop;
          if (Math.abs(finalDelta) > 2) {
            window.scrollBy({ top: finalDelta, behavior: "auto" });
          }
          finish();
          return;
        }

        pollTimer = setTimeout(stabilize, 100);
      };

      const waitForGlide = () => {
        if (cancelled) return;

        const y = window.scrollY;
        if (Math.abs(y - lastScrollY) > 1) {
          lastScrollY = y;
          lastScrollAt = performance.now();
        }

        const idleFor = performance.now() - lastScrollAt;
        if (idleFor >= 180 || performance.now() - startedAt >= SMOOTH_MAX_MS) {
          stabilize();
          return;
        }
        frame = requestAnimationFrame(waitForGlide);
      };

      const start = () => {
        if (cancelled) return;

        const element = document.getElementById(targetId);
        if (!element) {
          if (performance.now() - startedAt >= SMOOTH_MAX_MS) {
            finish();
            return;
          }
          retryTimer = setTimeout(start, LOCATE_INTERVAL_MS);
          return;
        }

        const { top, bottom } = getReaderViewport();
        const rect = element.getBoundingClientRect();
        if (!alignToTop && rect.top >= top && rect.bottom <= bottom) {
          finish();
          return;
        }

        window.scrollTo({
          top: Math.max(0, window.scrollY + rect.top - top),
          behavior: "smooth",
        });
        lastScrollY = window.scrollY;
        lastScrollAt = performance.now();
        frame = requestAnimationFrame(waitForGlide);
      };

      window.addEventListener("wheel", onUserScrollIntent, { passive: true });
      window.addEventListener("touchstart", onUserScrollIntent, {
        passive: true,
      });
      retryTimer = setTimeout(start, 0);

      return () => {
        finished = true;
        cancelled = true;
        if (retryTimer !== null) clearTimeout(retryTimer);
        if (pollTimer !== null) clearTimeout(pollTimer);
        if (frame !== null) cancelAnimationFrame(frame);
        window.removeEventListener("wheel", onUserScrollIntent);
        window.removeEventListener("touchstart", onUserScrollIntent);
      };
    }

    let cancelled = false;
    let finished = false;
    let retries = 0;
    let stableTicks = 0;
    let stableSince = 0;
    let fontsSettled = false;
    let locatedAt = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    // Audio seeks have no cover to hide behind, so settle quickly; deep links
    // and reflowing layout switches keep the stricter window.
    const strictSettle = hold || strict;
    const minSettle = strictSettle ? MIN_SETTLE_MS : 150;
    const maxSettle = strictSettle ? MAX_SETTLE_MS : 3000;
    const stableGrace = strictSettle ? STABLE_GRACE_MS : 200;
    const stableTicksNeeded = strictSettle ? STABLE_TICKS : 2;
    const fontWait = strictSettle ? FONT_WAIT_MS : 800;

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
      const delta = ayahOffset(targetId);
      if (delta !== null && Math.abs(delta) >= 1) {
        window.scrollBy({ top: delta, behavior: "auto" });
      }
      setSettledKey(targetKey);
    };

    const settle = () => {
      if (cancelled || finished) return;

      const delta = ayahOffset(targetId);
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
      if (ayahOffset(targetId) === null) {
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
  }, [
    targetKey,
    page,
    surahNumber,
    ayahNumber,
    hold,
    smooth,
    alignToTop,
    strict,
  ]);

  return settled;
}
