"use client";

import { RefObject, useCallback, useEffect, useRef } from "react";

interface ViewportAnchor {
  id: string;
  top: number;
  height: number;
}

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

function isVisible(element: HTMLElement, headerBottom: number) {
  const rect = element.getBoundingClientRect();
  return rect.bottom > headerBottom && rect.top < window.innerHeight;
}

function anchorFromPoint(x: number, y: number): HTMLElement | null {
  const hit = document.elementFromPoint(x, y);
  if (!(hit instanceof Element)) return null;

  const line = hit.closest<HTMLElement>("[data-quran-line]");
  if (line) {
    // The id lives on the first chunk of an ayah. Search only the line under
    // the pointer instead of every ayah on the page.
    let best: HTMLElement | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidate of line.querySelectorAll<HTMLElement>('[id^="ayah-"]')) {
      const rect = candidate.getBoundingClientRect();
      const distance =
        x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }
    if (best) return best;
  }

  return hit.closest<HTMLElement>('[id^="page-"]');
}

export function useQuranViewportAnchor(
  containerRef: RefObject<HTMLElement | null>,
  preferredAnchorId?: string,
) {
  const lastAnchorRef = useRef<ViewportAnchor | null>(null);
  const restoringRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const updateVisibleAnchor = useCallback(() => {
    if (restoringRef.current || typeof window === "undefined") return;

    const headerBottom = getHeaderBottom();
    let element: HTMLElement | null = null;

    if (preferredAnchorId) {
      const preferred = document.getElementById(preferredAnchorId);
      if (preferred && isVisible(preferred, headerBottom)) {
        element = preferred;
      }
    }

    // A couple of hit tests is far cheaper than scanning every ayah node on
    // every scroll frame. Sample both columns because the center of a
    // two-page spread is the gutter.
    let pageFallback: HTMLElement | null = null;
    for (const y of [headerBottom + 12, headerBottom + 64, window.innerHeight / 2]) {
      if (element) break;
      for (const ratio of [0.75, 0.5, 0.25]) {
        const hit = anchorFromPoint(
          window.innerWidth * ratio,
          Math.min(y, window.innerHeight - 1),
        );
        if (!hit) continue;
        if (hit.id.startsWith("ayah-")) {
          element = hit;
          break;
        }
        pageFallback ??= hit;
      }
    }
    element ??= pageFallback;

    if (!element) return;
    const rect = element.getBoundingClientRect();
    lastAnchorRef.current = {
      id: element.id,
      top: rect.top,
      height: rect.height,
    };
  }, [preferredAnchorId]);

  const restoreAnchor = useCallback(() => {
    const anchor = lastAnchorRef.current;
    if (!anchor || typeof window === "undefined") {
      // Do not leave the capture flag stuck when an early resize/observer
      // fires before the first anchor has been measured.
      restoringRef.current = false;
      return;
    }

    restoringRef.current = true;
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];

    const apply = () => {
      const element = document.getElementById(anchor.id);
      if (!element) return;

      const headerBottom = getHeaderBottom();
      const rect = element.getBoundingClientRect();
      const minTop = headerBottom + 4;
      const maxTop = Math.max(
        minTop,
        window.innerHeight - Math.min(rect.height, window.innerHeight - minTop - 12) - 8,
      );
      const targetTop = Math.min(Math.max(anchor.top, minTop), maxTop);
      const delta = rect.top - targetTop;
      if (Math.abs(delta) > 1) {
        window.scrollBy({ top: delta, behavior: "auto" });
      }
    };

    const schedule = (delay: number) => {
      timersRef.current.push(
        window.setTimeout(() => {
          apply();
        }, delay),
      );
    };

    requestAnimationFrame(() => {
      apply();
      schedule(100);
      schedule(350);
      schedule(900);
    });

    void document.fonts?.ready.then(() => {
      apply();
    });

    timersRef.current.push(
      window.setTimeout(() => {
        restoringRef.current = false;
        updateVisibleAnchor();
      }, 1200),
    );
  }, [updateVisibleAnchor]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleScroll = () => {
      if (frameRef.current !== null) return;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        updateVisibleAnchor();
      });
    };

    const handleResize = () => {
      restoringRef.current = true;
      restoreAnchor();
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    const container = containerRef.current;
    let lastWidth = container?.getBoundingClientRect().width ?? 0;
    const observer = container
      ? new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width ?? 0;
          if (Math.abs(width - lastWidth) < 1) return;
          lastWidth = width;
          restoringRef.current = true;
          restoreAnchor();
        })
      : null;

    if (container) observer?.observe(container);
    const initialFrame = requestAnimationFrame(updateVisibleAnchor);
    const initialTimer = window.setTimeout(updateVisibleAnchor, 300);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
      observer?.disconnect();
      cancelAnimationFrame(initialFrame);
      window.clearTimeout(initialTimer);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
      // Re-subscribing (for example when a deep-link anchor becomes known)
      // must not leave the capture loop permanently paused.
      restoringRef.current = false;
    };
  }, [containerRef, restoreAnchor, updateVisibleAnchor]);

  return { capture: updateVisibleAnchor, restore: restoreAnchor };
}
