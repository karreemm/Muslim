import { useState, useEffect, useRef } from "react";
import { getPrayerTimes } from "@/lib/services/prayerTimes/GetPrayerTimes";
import type { PrayerTimings } from "@/lib/services/prayerTimes/GetPrayerTimes";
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

export const usePrayerTimes = ({
  address,
  date,
  language,
  initialTimings = null,
  initialDate,
}: UsePrayerTimesProps): UsePrayerTimesReturn => {
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimings | null>(() =>
    initialTimings ? formatTimings(initialTimings) : null,
  );
  const [rawPrayerTimes, setRawPrayerTimes] = useState<PrayerTimings | null>(
    initialTimings,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedDateRef = useRef<string | null>(
    initialTimings ? (initialDate ?? null) : null,
  );

  useEffect(() => {
    if (loadedDateRef.current && loadedDateRef.current !== date) {
      loadedDateRef.current = null;
      setPrayerTimes(null);
      setRawPrayerTimes(null);
    }

    let active = true;

    const fetchPrayerTimes = async () => {
      if (!address) return;

      setLoading(true);
      setError(null);

      try {
        const timings = await getPrayerTimes(
          address.city?.[language] ?? "",
          address.country?.[language] ?? "",
          date,
          address.latitude,
          address.longitude,
        );

        if (!active) return;

        loadedDateRef.current = date;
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
