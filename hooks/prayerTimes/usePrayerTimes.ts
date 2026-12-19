import { useState, useEffect } from "react";
import { getPrayerTimes } from "@/lib/services/prayerTimes/GetPrayerTimes";
import type { PrayerTimings } from "@/lib/services/prayerTimes/GetPrayerTimes";
import {
  getCachedPrayerTimings,
  setCachedPrayerTimings,
} from "@/lib/services/prayerTimes/prayerTimesStorage";
import { formatTime12h } from "@/lib/dateFormatting";

export type { PrayerTimings } from "@/lib/services/prayerTimes/GetPrayerTimes";

export interface LocationData {
  city?: { en: string; ar: string };
  country?: { en: string; ar: string };
  latitude?: number;
  longitude?: number;
}

export interface UsePrayerTimesReturn {
  prayerTimes: PrayerTimings | null;
  rawPrayerTimes: PrayerTimings | null;
  loading: boolean;
  error: string | null;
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

function buildPrayerTimesCacheKey(address: LocationData, date: string): string {
  if (
    typeof address.latitude === "number" &&
    typeof address.longitude === "number"
  ) {
    return `${date}|gps:${address.latitude.toFixed(4)}:${address.longitude.toFixed(4)}`;
  }
  const city = address.city?.en ?? address.city?.ar ?? "";
  const country = address.country?.en ?? address.country?.ar ?? "";
  return `${date}|city:${city}|${country}`;
}

export const usePrayerTimes = ({
  address,
  date,
  language,
  initialTimings = null,
}: UsePrayerTimesProps): UsePrayerTimesReturn => {
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimings | null>(() =>
    initialTimings ? formatTimings(initialTimings) : null,
  );
  const [rawPrayerTimes, setRawPrayerTimes] = useState<PrayerTimings | null>(
    initialTimings,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setPrayerTimes(null);
      setRawPrayerTimes(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cacheKey = buildPrayerTimesCacheKey(address, date);
    const cached = getCachedPrayerTimings(cacheKey);
    if (cached) {
      setRawPrayerTimes(cached);
      setPrayerTimes(formatTimings(cached));
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setPrayerTimes(null);
    setRawPrayerTimes(null);
    setLoading(true);
    setError(null);

    const fetchPrayerTimes = async () => {
      try {
        const timings = await getPrayerTimes(
          address.city?.[language] ?? "",
          address.country?.[language] ?? "",
          date,
          address.latitude,
          address.longitude,
        );

        if (!active) return;

        setCachedPrayerTimings(cacheKey, timings);
        setRawPrayerTimes(timings);
        setPrayerTimes(formatTimings(timings));
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "An unknown error occurred");
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchPrayerTimes();
    return () => {
      active = false;
    };
  }, [address, date, language]);

  return { prayerTimes, rawPrayerTimes, loading, error };
};
