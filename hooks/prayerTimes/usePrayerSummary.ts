"use client";

import { useNextPrayer } from "./useNextPrayer";
import type { PrayerTimings } from "./usePrayerTimes";
import type { CalculablePrayer } from "./prayerWindow";
import {
  PRAYER_LABELS,
  formatPrayerTime,
  formatPrayerTimer,
} from "@/lib/prayerDisplay";

interface UsePrayerSummaryOptions {
  rawPrayerTimes: PrayerTimings | null;
  tomorrowFajr?: string | null;
  language: "en" | "ar";
}

export interface PrayerSummary {
  mode: "current" | "next";
  activePrayer: CalculablePrayer;
  prayerLabel: string;
  prayerTime: string;
  timerLabelKey: string;
  timerValue: string;
}

/** Shared current/next prayer summary with localized time and timer. */
export function usePrayerSummary({
  rawPrayerTimes,
  tomorrowFajr,
  language,
}: UsePrayerSummaryOptions): PrayerSummary | null {
  const {
    nextPrayer,
    currentPrayer,
    isCurrentWindow,
    timeRemaining,
    elapsedTime,
  } = useNextPrayer(rawPrayerTimes, tomorrowFajr);

  if (!rawPrayerTimes) return null;

  const showCurrent = isCurrentWindow && currentPrayer !== null;
  const activePrayer = showCurrent ? currentPrayer : nextPrayer;
  if (!activePrayer) return null;

  return {
    mode: showCurrent ? "current" : "next",
    activePrayer,
    prayerLabel: PRAYER_LABELS[language][activePrayer],
    prayerTime: formatPrayerTime(rawPrayerTimes[activePrayer], language),
    timerLabelKey: showCurrent
      ? "prayerTimes.startedFrom"
      : "prayerTimes.remaining",
    timerValue: formatPrayerTimer(
      showCurrent ? elapsedTime : timeRemaining,
      language,
    ),
  };
}
