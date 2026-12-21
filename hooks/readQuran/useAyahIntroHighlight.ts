"use client";

import { useCallback, useEffect, useState } from "react";

const SCROLL_KEYS = [
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
];

interface UseAyahIntroHighlightOptions {
  /** Stable key for the focused ayah. Null disables the intro highlight. */
  resetKey: string | null;
  /** Wait for the reader seek to settle before listening for user scroll. */
  ready?: boolean;
}

/**
 * Keeps the navigated ayah emphasised and the rest of the page muted until the
 * reader makes a real scroll/key/touch interaction after the seek settles.
 */
export function useAyahIntroHighlight({
  resetKey,
  ready = true,
}: UseAyahIntroHighlightOptions) {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const active = resetKey !== null && resetKey !== dismissedKey;

  const dismiss = useCallback(() => {
    if (resetKey) setDismissedKey(resetKey);
  }, [resetKey]);

  useEffect(() => {
    if (!active || !ready || !resetKey) return;

    let armed = false;
    let userIntent = false;
    const clearIntro = () => setDismissedKey(resetKey);
    const markIntent = () => {
      userIntent = true;
    };
    const handleScroll = () => {
      if (armed && userIntent) clearIntro();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.includes(event.key)) clearIntro();
    };
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 350);

    window.addEventListener("wheel", clearIntro, { passive: true });
    window.addEventListener("touchstart", markIntent, { passive: true });
    window.addEventListener("touchmove", clearIntro, { passive: true });
    window.addEventListener("pointerdown", markIntent, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener("wheel", clearIntro);
      window.removeEventListener("touchstart", markIntent);
      window.removeEventListener("touchmove", clearIntro);
      window.removeEventListener("pointerdown", markIntent);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [active, ready, resetKey]);

  return { active, dismiss };
}
