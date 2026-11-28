"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { prefetchQuranPage } from "@/lib/quranLayout/client";
import { prefetchQuranPageFont } from "@/hooks/readQuran/useQuranPageFont";

/**
 * Shared horizontal gutter for the page card, header, text, skeleton, and
 * placeholder. Scales with the viewport from 8px to 12px (px-2 to px-3).
 */
export const QURAN_PAGE_GUTTER = "clamp(8px, 1.5vw, 12px)";

interface QuranPageSlotProps {
  pageNumber: number;
  estimatedHeight: number;
  scrollMarginTop: string;
  forceMount?: boolean;
  suspendMount?: boolean;
  children: ReactNode;
}

export function QuranPageSlot({
  pageNumber,
  estimatedHeight,
  scrollMarginTop,
  forceMount = false,
  suspendMount = false,
  children,
}: QuranPageSlotProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const previousHeightRef = useRef(estimatedHeight);
  const lastMeasuredRef = useRef<number | null>(null);
  const [mounted, setMounted] = useState(forceMount);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);

  useEffect(() => {
    if (forceMount) setMounted(true);
  }, [forceMount]);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    // Fetch the layout and font well before the page is mounted, so mounting
    // does not expose a loading skeleton during a fast scroll.
    let prefetchObserver: IntersectionObserver | null = null;
    prefetchObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((candidate) => candidate.isIntersecting);
        if (!entry) return;

        prefetchQuranPage(pageNumber);

        // Pages inside the mount margin will mount immediately and load
        // their own font, so only prefetch fonts for the ring beyond it.
        const mountMargin = window.innerHeight;
        const rect = entry.boundingClientRect;
        const willMount =
          rect.bottom >= -mountMargin &&
          rect.top <= window.innerHeight + mountMargin;
        if (!willMount) prefetchQuranPageFont(pageNumber);

        prefetchObserver?.disconnect();
      },
      { rootMargin: "150% 0px 150% 0px" },
    );
    prefetchObserver.observe(element);

    const mountObserver = new IntersectionObserver(
      (entries) => {
        if (suspendMount) return;
        // Mount a full viewport ahead so fast scrolls never expose a
        // placeholder, then keep the page until it is two viewports away.
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
        }
      },
      { rootMargin: "100% 0px 100% 0px" },
    );

    const unmountObserver = new IntersectionObserver(
      (entries) => {
        if (forceMount) return;
        if (!entries.some((entry) => entry.isIntersecting)) {
          setMounted(false);
        }
      },
      { rootMargin: "200% 0px 200% 0px" },
    );

    mountObserver.observe(element);
    unmountObserver.observe(element);
    return () => {
      prefetchObserver?.disconnect();
      mountObserver.disconnect();
      unmountObserver.disconnect();
    };
  }, [forceMount, pageNumber, suspendMount]);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height ?? 0;
      const previousHeight = previousHeightRef.current;

      if (
        mounted &&
        previousHeight > 0 &&
        Math.abs(height - previousHeight) > 1 &&
        element.getBoundingClientRect().top < 0
      ) {
        const delta = height - previousHeight;
        requestAnimationFrame(() => {
          window.scrollBy({ top: delta, behavior: "auto" });
        });
      }

      previousHeightRef.current = height;

      const lastMeasured = lastMeasuredRef.current;
      if (lastMeasured === null || Math.abs(height - lastMeasured) > 1) {
        lastMeasuredRef.current = height;
        setMeasuredHeight(height);
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [mounted]);

  return (
    <div
      ref={wrapperRef}
      id={`page-${pageNumber}`}
      className="w-full flex justify-center"
      style={{
        scrollMarginTop,
        minHeight: mounted ? undefined : (measuredHeight ?? estimatedHeight),
        overflowAnchor: "none",
      }}
    >
      {mounted ? (
        children
      ) : (
        <div
          aria-hidden="true"
          className="surface-card w-full max-w-[800px] py-6"
          style={{
            height: measuredHeight ?? estimatedHeight,
            paddingInline: QURAN_PAGE_GUTTER,
          }}
        >
          <div className="h-full w-full animate-pulse rounded-xl bg-muted/20" />
        </div>
      )}
    </div>
  );
}
