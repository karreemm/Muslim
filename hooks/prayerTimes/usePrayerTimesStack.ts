"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Keeps a row of prayer times consistent: when the widest formatted time does
 * not fit its cell, every cell switches to a stacked layout with the meridiem
 * on a second line instead of letting one cell wrap by itself.
 */
export function usePrayerTimesStack(
  times: readonly string[],
  probeClassName: string,
  language: string,
) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useCallback((node: HTMLDivElement | null) => {
    setContainer(node);
  }, []);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [stacked, setStacked] = useState(false);
  const timesSignature = times.join("|");

  useEffect(() => {
    if (!container) return;

    const measure = () => {
      const probe = probeRef.current;
      if (!probe) return;
      const cells = Array.from(
        container.querySelectorAll<HTMLElement>("[data-prayer-key]"),
      ).filter((cell) => cell.getClientRects().length > 0);
      if (cells.length === 0) {
        setStacked(false);
        return;
      }
      const available = Math.min(
        ...cells.map((cell) => {
          const style = window.getComputedStyle(cell);
          const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
          const paddingRight = Number.parseFloat(style.paddingRight) || 0;
          return cell.clientWidth - paddingLeft - paddingRight;
        }),
      );
      const needed = probe.getBoundingClientRect().width;
      setStacked(needed > available + 0.5);
    };

    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(container);
    window.addEventListener("resize", measure);
    let cancelled = false;
    document.fonts?.ready
      .then(() => {
        if (!cancelled) measure();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [container, language, probeClassName, timesSignature]);

  const probeText = times.reduce(
    (longest, time) => (time.length > longest.length ? time : longest),
    "",
  );

  return { containerRef, probeRef, probeText, stacked };
}
