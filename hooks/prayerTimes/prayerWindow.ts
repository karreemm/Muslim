import type { PrayerTimings } from "@/lib/services/prayerTimes/GetPrayerTimes";

/** How long the page keeps showing the prayer that just started. */
export const PRAYER_WINDOW_MINUTES = 15;

export const CALCULABLE_PRAYER_KEYS = [
  "Fajr",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
] as const;

export type CalculablePrayer = (typeof CALCULABLE_PRAYER_KEYS)[number];

export interface PrayerWindowState {
  currentPrayer: CalculablePrayer | null;
  currentPrayerStart: string | null;
  elapsedSeconds: number;
  nextPrayer: CalculablePrayer | null;
  nextPrayerStart: string | null;
  remainingSeconds: number;
  isCurrentWindow: boolean;
}

const SECONDS_PER_DAY = 24 * 60 * 60;

/** Parses an `HH:MM` value into seconds from midnight. */
export function parsePrayerTimeToSeconds(value: string | undefined): number | null {
  if (!value) return null;

  const [hoursPart, minutesPart] = value.trim().split(":");
  const hours = Number(hoursPart);
  const minutes = Number(minutesPart);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  return hours * 60 * 60 + minutes * 60;
}

/** Formats a duration as `HH:MM:SS`, never negative. */
export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
}

export function getPrayerWindowState(
  prayerTimes: PrayerTimings | null | undefined,
  now: Date = new Date(),
  windowMinutes: number = PRAYER_WINDOW_MINUTES,
  tomorrowFajr?: string | null,
): PrayerWindowState {
  const emptyState: PrayerWindowState = {
    currentPrayer: null,
    currentPrayerStart: null,
    elapsedSeconds: 0,
    nextPrayer: null,
    nextPrayerStart: null,
    remainingSeconds: 0,
    isCurrentWindow: false,
  };

  if (!prayerTimes) return emptyState;

  const nowSeconds =
    now.getHours() * 3600 +
    now.getMinutes() * 60 +
    now.getSeconds() +
    now.getMilliseconds() / 1000;
  const windowSeconds = Math.max(0, windowMinutes * 60);

  const prayers = CALCULABLE_PRAYER_KEYS.flatMap((key) => {
    const startSeconds = parsePrayerTimeToSeconds(prayerTimes[key]);
    if (startSeconds === null) return [];
    return [{ key, startSeconds, start: prayerTimes[key] }];
  });

  if (prayers.length === 0) return emptyState;

  let current: (typeof prayers)[number] | null = null;
  for (const prayer of prayers) {
    if (
      nowSeconds >= prayer.startSeconds &&
      nowSeconds < prayer.startSeconds + windowSeconds
    ) {
      if (!current || prayer.startSeconds > current.startSeconds) {
        current = prayer;
      }
    }
  }

  let next: (typeof prayers)[number] | null = null;
  let nextSecondsAway = Number.POSITIVE_INFINITY;
  const tomorrowFajrSeconds = parsePrayerTimeToSeconds(tomorrowFajr ?? undefined);

  for (const prayer of prayers) {
    let secondsAway = prayer.startSeconds - nowSeconds;
    let nextStart = prayer.start;

    if (secondsAway <= 0) {
      if (prayer.key === "Fajr" && tomorrowFajrSeconds !== null) {
        secondsAway = tomorrowFajrSeconds + SECONDS_PER_DAY - nowSeconds;
        nextStart = tomorrowFajr ?? prayer.start;
      } else {
        secondsAway += SECONDS_PER_DAY;
      }
    }

    if (secondsAway < nextSecondsAway) {
      nextSecondsAway = secondsAway;
      next = { ...prayer, start: nextStart };
    }
  }

  if (!next) return emptyState;

  return {
    currentPrayer: current?.key ?? null,
    currentPrayerStart: current?.start ?? null,
    elapsedSeconds: current ? Math.floor(nowSeconds - current.startSeconds) : 0,
    nextPrayer: next.key,
    nextPrayerStart: next.start,
    remainingSeconds: Math.floor(nextSecondsAway),
    isCurrentWindow: current !== null,
  };
}
