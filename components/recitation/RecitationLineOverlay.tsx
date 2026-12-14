"use client";

import { useLayoutEffect, useRef, useState } from "react";

interface LineSegment {
  left: number;
  top: number;
  width: number;
}

/**
 * Draws the faint writing line from the real word boxes. Using one overlay for
 * the whole page avoids the doubled/darker 1px lines caused by per-word
 * subpixel positions.
 */
export function RecitationLineOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  const [segments, setSegments] = useState<LineSegment[]>([]);

  useLayoutEffect(() => {
    const overlay = ref.current;
    const parent = overlay?.parentElement;
    if (!overlay || !parent) return;

    const update = () => {
      const overlayRect = overlay.getBoundingClientRect();
      const groups = new Map<string, DOMRect[]>();

      const elements = Array.from(
        parent.querySelectorAll<HTMLElement>('[data-recitation-line="show"]'),
      );

      for (const element of elements) {
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        // Group by the visual Quran line only. Splitting by verse created
        // separate 1px lines at slightly different subpixel positions on the
        // same line, which looked thicker in some verses.
        const line =
          element.closest<HTMLElement>("[data-quran-line]")?.dataset
            .quranLine ?? "";
        const group = groups.get(line);
        if (group) group.push(rect);
        else groups.set(line, [rect]);
      }

      const next: LineSegment[] = [];

      for (const rects of groups.values()) {
        const ordered = [...rects].sort((a, b) => a.left - b.left);
        const bottoms = ordered
          .map((rect) => rect.bottom)
          .sort((a, b) => a - b);
        const middle = bottoms[Math.floor(bottoms.length / 2)] ?? bottoms[0];
        const top = Math.round(middle - overlayRect.top);
        let start = ordered[0].left;
        let end = ordered[0].right;

        const flush = () => {
          next.push({
            left: start - overlayRect.left,
            top,
            width: Math.max(1, end - start),
          });
        };

        for (let index = 1; index < ordered.length; index += 1) {
          const rect = ordered[index];
          if (rect.left - end <= 1.5) {
            end = Math.max(end, rect.right);
          } else {
            flush();
            start = rect.left;
            end = rect.right;
          }
        }

        flush();
      }

      setSegments(next);
    };

    update();

    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(parent);
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(parent, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-recitation-line"],
    });
    window.addEventListener("resize", update);
    if (document.fonts) {
      void document.fonts.ready.then(update).catch(() => {});
    }

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0"
    >
      {segments.map((segment, index) => (
        <span
          key={`${segment.top}-${segment.left}-${segment.width}-${index}`}
          className="absolute h-px bg-muted-foreground/20"
          style={{
            left: segment.left,
            top: segment.top,
            width: segment.width,
          }}
        />
      ))}
    </div>
  );
}
