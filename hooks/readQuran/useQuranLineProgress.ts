"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

import { getReaderViewport } from "@/lib/quranLayout/readerViewport";

interface UseQuranLineProgressOptions {
  containerRef: RefObject<HTMLElement | null>;
  startPage?: number;
  pageLineCounts?: number[];
  totalLines?: number;
  onProgressChange?: (progress: number | null) => void;
}

export function useQuranLineProgress({
  containerRef,
  startPage,
  pageLineCounts,
  totalLines,
  onProgressChange,
}: UseQuranLineProgressOptions) {
  const prefixRef = useRef<number[]>([]);
  const lastProgressRef = useRef<number | null>(null);

  useEffect(() => {
    const prefix: number[] = [];
    let total = 0;
    for (const count of pageLineCounts ?? []) {
      prefix.push(total);
      total += count;
    }
    prefixRef.current = prefix;
  }, [pageLineCounts]);

  const update = useCallback(() => {
    if (!onProgressChange) return;

    if (!startPage || !totalLines || totalLines <= 0 || !pageLineCounts?.length) {
      lastProgressRef.current = null;
      onProgressChange(null);
      return;
    }

    // Find the bottom-most ayah line currently visible. The document order is
    // page order, then line order, so search backwards.
    const lineElements =
      document.querySelectorAll<HTMLElement>("[data-quran-line]");
    let target: HTMLElement | null = null;
    const viewport = getReaderViewport();
    for (let index = lineElements.length - 1; index >= 0; index -= 1) {
      const element = lineElements[index];
      const rect = element.getBoundingClientRect();
      if (rect.bottom <= viewport.top) continue;
      if (rect.top >= viewport.bottom) continue;
      target = element;
      break;
    }
    if (!target) {
      // If every line is above the reading viewport, the reader has scrolled
      // past the last line (for example by dragging the scrollbar or pressing
      // End). Finish the bar so progress cannot remain stuck below 100%.
      const lastLine = lineElements[lineElements.length - 1];
      if (!lastLine || lastLine.getBoundingClientRect().bottom > viewport.top) {
        return;
      }
      if (
        lastProgressRef.current !== null &&
        Math.abs(100 - lastProgressRef.current) < 0.05
      ) {
        return;
      }
      lastProgressRef.current = 100;
      onProgressChange(100);
      return;
    }

    const pageElement = target.closest<HTMLElement>('[id^="page-"]');
    if (!pageElement) return;
    const pageNumber = Number(pageElement.id.replace("page-", ""));
    const pageIndex = pageNumber - startPage;
    if (pageIndex < 0 || pageIndex >= pageLineCounts.length) return;

    const pageLineCount = pageLineCounts[pageIndex] ?? 0;
    if (pageLineCount <= 0) return;

    const pageLines =
      pageElement.querySelectorAll<HTMLElement>("[data-quran-line]");
    const ordinal = Array.prototype.indexOf.call(pageLines, target);
    if (ordinal < 0) return;

    const globalIndex =
      (prefixRef.current[pageIndex] ?? 0) +
      Math.min(ordinal, pageLineCount - 1);
    const next = Math.min(
      100,
      Math.max(0, ((globalIndex + 1) / totalLines) * 100),
    );

    if (
      lastProgressRef.current !== null &&
      Math.abs(next - lastProgressRef.current) < 0.05
    ) {
      return;
    }
    lastProgressRef.current = next;
    onProgressChange(next);
  }, [onProgressChange, pageLineCounts, startPage, totalLines]);

  useEffect(() => {
    let frame: number | null = null;
    const schedule = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        update();
      });
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    const container = containerRef.current;
    const resizeObserver = container ? new ResizeObserver(schedule) : null;
    if (container) resizeObserver?.observe(container);

    const mutationObserver = container
      ? new MutationObserver(schedule)
      : null;
    if (container) {
      mutationObserver?.observe(container, { childList: true, subtree: true });
    }

    schedule();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [containerRef, update]);
}
