"use client";

export interface ReaderViewport {
  top: number;
  bottom: number;
}

/**
 * Visible reading area between the fixed navigation/reading controls and the
 * audio player (or the mobile bottom bar when no player is open).
 */
export function getReaderViewport(): ReaderViewport {
  if (typeof window === "undefined") return { top: 0, bottom: 0 };

  const controls = document.querySelector<HTMLElement>(
    "[data-quran-reading-controls]",
  );
  const player = document.querySelector<HTMLElement>("[data-audio-player]");
  const root = getComputedStyle(document.documentElement);
  const bottomNav =
    Number.parseFloat(root.getPropertyValue("--bottom-nav-height")) || 0;

  const top = (controls?.getBoundingClientRect().bottom ?? 64) + 16;
  const bottomEdge = player
    ? player.getBoundingClientRect().top
    : window.innerHeight - bottomNav;
  const bottom = bottomEdge - 16;

  return { top, bottom: Math.max(top, bottom) };
}
