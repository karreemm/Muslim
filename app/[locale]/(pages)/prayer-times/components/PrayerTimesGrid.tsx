"use client";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";
import { usePrayerTimesStack } from "@/hooks/prayerTimes";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  formatPrayerTime,
  splitPrayerTime,
} from "@/lib/prayerDisplay";
import type { PrayerTimings } from "@/lib/services/prayerTimes/calculatePrayerTimes";

interface PrayerTimesGridProps {
  language: "en" | "ar";
  rawPrayerTimes: PrayerTimings | null;
  highlightedPrayer: string | null;
}

export default function PrayerTimesGrid({
  language,
  rawPrayerTimes,
  highlightedPrayer,
}: PrayerTimesGridProps) {
  const prayerTimes = PRAYER_KEYS.map((key) =>
    formatPrayerTime(rawPrayerTimes?.[key], language),
  );
  const { containerRef, probeRef, probeText, stacked } = usePrayerTimesStack(
    prayerTimes,
    "text-sm font-bold leading-tight tabular-nums sm:text-xs",
    language,
  );

  return (
    <div
      ref={containerRef}
      data-prayer-times-list=""
      className="relative grid grid-cols-1 gap-2 sm:grid-cols-6 sm:gap-2.5"
    >
      <span
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap text-sm font-bold leading-tight tabular-nums sm:text-xs"
      >
        {probeText}
      </span>
      {PRAYER_KEYS.map((key, index) => {
        const highlighted = key === highlightedPrayer;
        const label = PRAYER_LABELS[language][key];
        const time = prayerTimes[index] ?? "--:--";
        const { time: clockTime, period } = splitPrayerTime(time);

        return (
          <div
            key={key}
            data-prayer-key={key}
            className={cn(
              "surface-card flex items-center justify-between gap-3 px-4 py-3 transition-colors sm:flex-col sm:justify-center sm:gap-1.5 sm:px-2 sm:py-3.5",
              highlighted
                ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                : "text-foreground",
            )}
          >
            <span
              className={cn(
                "text-sm font-semibold sm:text-xs",
                highlighted ? "text-primary-foreground" : "text-foreground",
              )}
            >
              {label}
            </span>
            {stacked ? (
              <span
                dir="ltr"
                className={cn(
                  "flex flex-col items-end text-sm font-bold leading-tight tabular-nums sm:items-center sm:text-xs",
                  highlighted
                    ? "text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                <span>{clockTime}</span>
                {period ? <span>{period}</span> : null}
              </span>
            ) : (
              <span
                dir="ltr"
                className={cn(
                  "whitespace-nowrap text-sm font-bold tabular-nums sm:text-xs",
                  highlighted
                    ? "text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {time}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
