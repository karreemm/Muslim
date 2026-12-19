import { useMemo } from "react";
import {
  addDaysToDateKey,
  calculatePrayerTimes,
} from "@/lib/services/prayerTimes/calculatePrayerTimes";
import type { PrayerTimings } from "@/lib/services/prayerTimes/calculatePrayerTimes";
import { formatTime12h } from "@/lib/dateFormatting";

export type { PrayerTimings } from "@/lib/services/prayerTimes/calculatePrayerTimes";

export interface LocationData {
  city?: { en: string; ar: string };
  country?: { en: string; ar: string };
  latitude?: number;
  longitude?: number;
  timeZone?: string;
}

export interface UsePrayerTimesReturn {
  prayerTimes: PrayerTimings | null;
  rawPrayerTimes: PrayerTimings | null;
  loading: boolean;
  error: string | null;
  tomorrowFajr: string | null;
}

export interface UsePrayerTimesProps {
  address: LocationData | null;
  date: string;
  language: "en" | "ar";
  initialTimings?: PrayerTimings | null;
  initialDate?: string;
}

function formatTimings(timings: PrayerTimings): PrayerTimings {
  return {
    Fajr: formatTime12h(timings.Fajr),
    Sunrise: formatTime12h(timings.Sunrise),
    Dhuhr: formatTime12h(timings.Dhuhr),
    Asr: formatTime12h(timings.Asr),
    Maghrib: formatTime12h(timings.Maghrib),
    Isha: formatTime12h(timings.Isha),
  };
}

function resolveCoordinates(
  address: LocationData | null,
): { latitude: number; longitude: number; timeZone: string } | null {
  if (!address) return null;
  const { latitude, longitude } = address;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }
  return {
    latitude,
    longitude,
    timeZone: address.timeZone || "Africa/Cairo",
  };
}

export const usePrayerTimes = ({
  address,
  date,
}: UsePrayerTimesProps): UsePrayerTimesReturn => {
  const coordinates = useMemo(() => resolveCoordinates(address), [address]);

  const rawPrayerTimes = useMemo(() => {
    if (!coordinates || !date) return null;
    try {
      return calculatePrayerTimes({
        date,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        timeZone: coordinates.timeZone,
      });
    } catch {
      return null;
    }
  }, [coordinates, date]);

  const tomorrowFajr = useMemo(() => {
    if (!coordinates || !date) return null;
    try {
      return calculatePrayerTimes({
        date: addDaysToDateKey(date, 1),
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        timeZone: coordinates.timeZone,
      }).Fajr;
    } catch {
      return null;
    }
  }, [coordinates, date]);

  const prayerTimes = useMemo(
    () => (rawPrayerTimes ? formatTimings(rawPrayerTimes) : null),
    [rawPrayerTimes],
  );

  return {
    prayerTimes,
    rawPrayerTimes,
    loading: false,
    error: null,
    tomorrowFajr,
  };
};
