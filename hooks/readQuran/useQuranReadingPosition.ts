"use client";

import { useEffect, useRef } from "react";

import { getReaderViewport } from "@/lib/quranLayout/readerViewport";
import type { AyahPosition } from "@/types/khatma";

interface UseQuranReadingPositionOptions {
  enabled: boolean;
  endPosition?: AyahPosition | null;
  onPositionChange?: (position: AyahPosition) => void;
  onEndPassed?: () => void;
}

const VERSE_KEY_PATTERN = /^(\d+):(\d+)$/;

function positionKey(position: AyahPosition): string {
  return `${position.surahNumber}:${position.ayahNumber}:${position.page}`;
}

function endKeyOf(position: AyahPosition | null | undefined): string {
  return position ? `${position.surahNumber}:${position.ayahNumber}` : "";
}

function verseOrdinal(surah: number, ayah: number): number {
  return surah * 1000 + ayah;
}

function versePositionFromLine(line: HTMLElement): AyahPosition | null {
  const elements = line.querySelectorAll<HTMLElement>("[data-verse-key]");
  if (elements.length === 0) return null;

  let bestSurah = 0;
  let bestAyah = 0;
  for (const element of elements) {
    const key = element.dataset.verseKey;
    if (!key) continue;
    const match = VERSE_KEY_PATTERN.exec(key);
    if (!match) continue;
    const surah = Number(match[1]);
    const ayah = Number(match[2]);
    if (
      surah > bestSurah ||
      (surah === bestSurah && ayah > bestAyah)
    ) {
      bestSurah = surah;
      bestAyah = ayah;
    }
  }

  if (!bestSurah || !bestAyah) return null;

  const pageElement = line.closest<HTMLElement>('[id^="page-"]');
  const page = pageElement
    ? Number(pageElement.id.replace("page-", ""))
    : 1;
  if (!Number.isFinite(page) || page < 1) return null;

  return { surahNumber: bestSurah, ayahNumber: bestAyah, page };
}

function getActiveLine(): HTMLElement | null {
  const { top, bottom } = getReaderViewport();
  if (!(bottom > top)) return null;

  const lines = document.querySelectorAll<HTMLElement>("[data-quran-line]");
  let activeLine: HTMLElement | null = null;
  for (const line of lines) {
    const rect = line.getBoundingClientRect();
    if (rect.bottom <= top || rect.top >= bottom) continue;
    activeLine = line;
  }
  return activeLine;
}

function hasPassedEnd(
  endPosition: AyahPosition,
  activePosition: AyahPosition,
  viewport: { top: number; bottom: number },
): boolean {
  if (
    verseOrdinal(activePosition.surahNumber, activePosition.ayahNumber) >
    verseOrdinal(endPosition.surahNumber, endPosition.ayahNumber)
  ) {
    return true;
  }

  const endElements = document.querySelectorAll<HTMLElement>(
    `[data-verse-key="${endPosition.surahNumber}:${endPosition.ayahNumber}"]`,
  );
  if (endElements.length === 0) return false;

  let endLine: HTMLElement | null = null;
  for (const element of endElements) {
    const line = element.closest<HTMLElement>("[data-quran-line]");
    if (line) endLine = line;
  }
  if (!endLine) return false;

  const rect = endLine.getBoundingClientRect();
  if (rect.bottom <= viewport.top + 4) return true;

  const atDocumentBottom =
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 2;
  if (
    atDocumentBottom &&
    endPosition.surahNumber === 114 &&
    endPosition.ayahNumber === 6 &&
    rect.bottom <= viewport.bottom + 2
  ) {
    return true;
  }

  return false;
}

/**
 * Tracks the ayah at the visible reading line between the sticky controls and
 * the bottom nav/audio player, and reports it for auto-saving and wird turns.
 */
export function useQuranReadingPosition({
  enabled,
  endPosition,
  onPositionChange,
  onEndPassed,
}: UseQuranReadingPositionOptions) {
  const onPositionChangeRef = useRef(onPositionChange);
  const onEndPassedRef = useRef(onEndPassed);
  const endPositionRef = useRef(endPosition);
  const lastPositionRef = useRef<AyahPosition | null>(null);

  useEffect(() => {
    onPositionChangeRef.current = onPositionChange;
    onEndPassedRef.current = onEndPassed;
    endPositionRef.current = endPosition;
  }, [endPosition, onEndPassed, onPositionChange]);

  const endKey = endKeyOf(endPosition);

  useEffect(() => {
    if (!enabled) return;

    let frame: number | null = null;
    let armed = false;
    let userIntent = false;
    let hasUserScrolled = false;
    let lastReportedKey = "";
    let passedEndKey: string | null = null;
    let disposed = false;

    let resizeObserver: ResizeObserver | null = null;
    let observedControls: HTMLElement | null = null;
    let observedPlayer: HTMLElement | null = null;

    const observeOverlays = () => {
      if (typeof ResizeObserver === "undefined") return;
      if (!resizeObserver) resizeObserver = new ResizeObserver(schedule);
      const controls = document.querySelector<HTMLElement>(
        "[data-quran-reading-controls]",
      );
      if (controls && controls !== observedControls) {
        observedControls = controls;
        resizeObserver.observe(controls);
      }
      const player = document.querySelector<HTMLElement>(
        "[data-audio-player]",
      );
      if (player && player !== observedPlayer) {
        observedPlayer = player;
        resizeObserver.observe(player);
      }
    };

    const finish = () => {
      if (!hasUserScrolled) return;
      const activeLine = getActiveLine();
      if (!activeLine) return;
      const position = versePositionFromLine(activeLine);
      if (!position) return;

      const key = positionKey(position);
      if (key !== lastReportedKey) {
        lastReportedKey = key;
        lastPositionRef.current = position;
        onPositionChangeRef.current?.(position);
      }

      const currentEnd = endPositionRef.current;
      const currentEndKey = endKeyOf(currentEnd);
      if (
        currentEnd &&
        currentEndKey &&
        passedEndKey !== currentEndKey
      ) {
        const viewport = getReaderViewport();
        if (hasPassedEnd(currentEnd, position, viewport)) {
          passedEndKey = currentEndKey;
          onEndPassedRef.current?.();
        }
      }
    };

    function schedule() {
      if (frame !== null || disposed) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        if (disposed) return;
        observeOverlays();
        finish();
      });
    }

    const handleScroll = () => {
      if (!armed || !userIntent) return;
      hasUserScrolled = true;
      schedule();
    };

    const markIntent = () => {
      userIntent = true;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        [
          "ArrowDown",
          "ArrowUp",
          "PageDown",
          "PageUp",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      ) {
        userIntent = true;
        handleScroll();
      }
    };

    const handleViewportChange = () => {
      if (hasUserScrolled || armed) schedule();
    };

    const handlePageHide = () => {
      if (hasUserScrolled) finish();
    };

    const handleHidden = () => {
      if (document.visibilityState === "hidden" && hasUserScrolled) {
        finish();
      }
    };

    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 300);

    observeOverlays();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", markIntent, { passive: true });
    window.addEventListener("touchstart", markIntent, { passive: true });
    window.addEventListener("touchmove", markIntent, { passive: true });
    window.addEventListener("pointerdown", markIntent, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("orientationchange", handleViewportChange);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleHidden);

    const mutationObserver =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            observeOverlays();
            schedule();
          });
    mutationObserver?.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      disposed = true;
      window.clearTimeout(armTimer);
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", markIntent);
      window.removeEventListener("touchstart", markIntent);
      window.removeEventListener("touchmove", markIntent);
      window.removeEventListener("pointerdown", markIntent);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("orientationchange", handleViewportChange);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleHidden);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [enabled, endKey]);

  return {
    getLastPosition: () => lastPositionRef.current,
    reset: () => {
      lastPositionRef.current = null;
    },
  };
}
