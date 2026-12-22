"use client";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  formatPrayerTime,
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
  return (
    <div
      data-prayer-times-list=""
      className="grid grid-cols-1 gap-2 sm:grid-cols-6 sm:gap-2.5"
    >
      {PRAYER_KEYS.map((key) => {
        const highlighted = key === highlightedPrayer;
        const label = PRAYER_LABELS[language][key];
        const time = formatPrayerTime(rawPrayerTimes?.[key], language);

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
            <span
              dir="ltr"
              className={cn(
                "text-sm font-bold tabular-nums sm:text-xs",
                highlighted
                  ? "text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {time}
            </span>
          </div>
        );
      })}
    </div>
  );
}
