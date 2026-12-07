"use client";

import { useEffect, useRef } from "react";

function getHeaderBottom() {
  if (typeof window === "undefined") return 0;
  const controlsHeight =
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--quran-reading-controls-height",
      ),
    ) || 0;
  return 64 + controlsHeight + 8;
}

export function useActiveQuranPage(
  sortedPageNumbers: number[],
  onActivePageChange?: (pageNumber: number) => void,
) {
  const lastPageRef = useRef<number | null>(null);

  useEffect(() => {
    if (!onActivePageChange || sortedPageNumbers.length === 0) return;

    let frame: number | null = null;
    let lastRun = 0;

    const updateActivePage = () => {
      const now = performance.now();
      if (now - lastRun < 80) return;
      lastRun = now;

      // Sample both columns: the horizontal center of a two-page spread is the
      // gutter, so the old single center sample could miss the page entirely.
      const headerBottom = getHeaderBottom();
      const pageElement = [headerBottom + 8, headerBottom + 64].reduce<
        HTMLElement | null
      >((found, y) => {
        if (found) return found;
        for (const ratio of [0.75, 0.5, 0.25]) {
          const hit = document.elementFromPoint(
            window.innerWidth * ratio,
            Math.min(y, window.innerHeight - 1),
          );
          const candidate = hit?.closest<HTMLElement>('[id^="page-"]');
          if (candidate) return candidate;
        }
        return null;
      }, null);
      const parsedPage = pageElement
        ? Number(pageElement.id.replace("page-", ""))
        : null;
      const activePage =
        parsedPage !== null && sortedPageNumbers.includes(parsedPage)
          ? parsedPage
          : (lastPageRef.current ?? sortedPageNumbers[0]);

      if (activePage !== lastPageRef.current) {
        lastPageRef.current = activePage;
        onActivePageChange(activePage);
      }
    };

    const handleScroll = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        updateActivePage();
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    updateActivePage();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [onActivePageChange, sortedPageNumbers]);
}
