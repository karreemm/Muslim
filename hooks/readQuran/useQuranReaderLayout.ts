"use client";

import { useEffect, useRef } from "react";

import { useMediaQuery } from "@/hooks/general/useMediaQuery";
import { getReaderViewport } from "@/lib/quranLayout/readerViewport";
import type { QuranPagesPerView } from "./useQuranPagesPerView";

interface UseQuranReaderLayoutOptions {
  pagesPerView: QuranPagesPerView;
  setPagesPerView: (value: QuranPagesPerView) => void;
  fontSize: number;
  currentPage: number | null;
  firstPage?: number;
  pageCount: number;
}

/**
 * Keep the ayah/page at the reading line when the grid changes width.
 * The existing viewport anchor can be overwritten by the reflow scroll, so
 * capture the target before the mode switch and align it again afterwards.
 */
function captureVisibleAnchor() {
  if (typeof window === "undefined") return null;

  const { top, bottom } = getReaderViewport();
  const ayah = Array.from(
    document.querySelectorAll<HTMLElement>('[id^="ayah-"]'),
  ).find((element) => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > top && rect.top < bottom;
  });
  if (ayah) return ayah.id;

  const page = Array.from(
    document.querySelectorAll<HTMLElement>('[id^="page-"]'),
  ).find((element) => element.getBoundingClientRect().bottom > top);
  return page?.id ?? null;
}

export function useQuranReaderLayout({
  pagesPerView,
  setPagesPerView,
  fontSize,
  currentPage,
  firstPage,
  pageCount,
}: UseQuranReaderLayoutOptions) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const twoColumnLayout = pagesPerView === 2 && isDesktop && pageCount > 1;
  const pageFontSize = twoColumnLayout
    ? Math.max(8, Math.round(fontSize * 0.5))
    : fontSize;

  const pendingAnchorRef = useRef<string | null>(null);

  const handlePagesPerViewChange = (value: QuranPagesPerView) => {
    pendingAnchorRef.current =
      captureVisibleAnchor() ??
      (currentPage !== null ? `page-${currentPage}` : undefined) ??
      (firstPage !== undefined ? `page-${firstPage}` : null);
    setPagesPerView(value);
  };

  useEffect(() => {
    const target = pendingAnchorRef.current;
    if (!target) return;
    pendingAnchorRef.current = null;

    let cancelled = false;
    const align = () => {
      if (cancelled) return;
      const element = document.getElementById(target);
      if (!element) return;

      element.scrollIntoView({
        block: "start",
        inline: "nearest",
        behavior: "auto",
      });
      if (target.startsWith("ayah-")) {
        // Ayahs have no scroll-margin; keep them below the sticky controls.
        const { top } = getReaderViewport();
        window.scrollBy({ top: -(top + 8), behavior: "auto" });
      }
    };

    const frame = requestAnimationFrame(align);
    const timer = window.setTimeout(align, 300);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [pagesPerView]);

  return { pageFontSize, handlePagesPerViewChange };
}
