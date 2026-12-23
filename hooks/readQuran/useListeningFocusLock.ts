"use client";

import { useEffect, useMemo } from "react";

import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranLayoutIndex } from "./useQuranLayoutIndex";

const SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
]);

function isScrollableOverlayTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest('[data-audio-player], [role="dialog"]'))
  );
}

function useLockPageScroll(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof window === "undefined") return;

    const html = document.documentElement;
    const body = document.body;
    const previous = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverscroll: body.style.overscrollBehavior,
      scrollbarGutter: html.style.scrollbarGutter,
    };

    // Lock the root only. Locking body as well breaks the sticky reader
    // controls' `position: sticky` offset.
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    html.style.scrollbarGutter = "stable";

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || isScrollableOverlayTarget(event.target)) return;
      event.preventDefault();
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) return;
      if (isScrollableOverlayTarget(event.target)) return;
      if (event.cancelable) event.preventDefault();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !SCROLL_KEYS.has(event.key)) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          'input, textarea, select, button, a, [contenteditable="true"], [role="dialog"], [role="textbox"], [data-audio-player]',
        )
      ) {
        return;
      }
      // Only block the browser's default page scroll; other keyboard
      // shortcuts (e.g. Space toggling the player) still receive the event.
      event.preventDefault();
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("keydown", handleKeyDown);
      html.style.overflow = previous.htmlOverflow;
      html.style.overscrollBehavior = previous.htmlOverscroll;
      body.style.overscrollBehavior = previous.bodyOverscroll;
      html.style.scrollbarGutter = previous.scrollbarGutter;
    };
  }, [locked]);
}

interface UseListeningFocusLockOptions {
  lockScroll?: boolean;
}

/**
 * Keeps the reader focused on the playing ayah while the listening focus lock
 * is enabled. The lock is only active when the playing ayah belongs to the
 * pages currently rendered by the reader.
 */
export function useListeningFocusLock(
  pageNumbers: readonly number[],
  { lockScroll = true }: UseListeningFocusLockOptions = {},
) {
  const { index } = useQuranLayoutIndex();
  const {
    isPlayerVisible,
    surahNumber: audioSurahNumber,
    activeAyahIndex,
    isListeningFocusLocked,
  } = useQuranAudio();

  const activeAyahNumber = activeAyahIndex + 1;
  const activePage = useMemo(() => {
    if (!index || !isPlayerVisible || !audioSurahNumber) return null;
    return (
      index.verseToPages[`${audioSurahNumber}:${activeAyahNumber}`]?.[0] ??
      null
    );
  }, [activeAyahNumber, audioSurahNumber, index, isPlayerVisible]);

  const isListeningActive = Boolean(
    isPlayerVisible &&
      activePage !== null &&
      pageNumbers.includes(activePage),
  );
  const focusActive = isListeningActive && isListeningFocusLocked;

  useLockPageScroll(focusActive && lockScroll);

  return {
    isListeningActive,
    isListeningFocusLocked,
    focusActive,
    activeSurahNumber: isListeningActive ? (audioSurahNumber ?? 0) : 0,
    activeAyahNumber: isListeningActive ? activeAyahNumber : 0,
    activePage,
  };
}
