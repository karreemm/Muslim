"use client";

import { useEffect, useState } from "react";

import { formatLocalDateKey } from "@/lib/dateFormatting";

/** Returns the local calendar date key, refreshed at focus and midnight. */
export function useLocalDateKey(): string | null {
  const [dateKey, setDateKey] = useState<string | null>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;

    const sync = () => {
      setDateKey(formatLocalDateKey());
    };

    const scheduleMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now);
      nextMidnight.setHours(24, 0, 0, 0);
      midnightTimer = setTimeout(() => {
        sync();
        scheduleMidnight();
      }, Math.max(1000, nextMidnight.getTime() - now.getTime() + 1000));
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") sync();
    };

    sync();
    scheduleMidnight();
    interval = setInterval(sync, 60_000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      if (interval) clearInterval(interval);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return dateKey;
}
