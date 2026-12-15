"use client";

import { useEffect, useState } from "react";
import { usePrayerTimes, type PrayerTimings } from "@/hooks/prayerTimes";
import { useZekrCounter } from "@/context/features/ZekrCounterContext";
import { useLanguage } from "@/context/general/LanguageContext";
import { STORAGE_KEYS, readJSON, readString, writeString } from "@/lib/storage";

const POST_SALAH_CATEGORY = "25";

const DEFAULT_ADDRESS = {
  city: { en: "Cairo", ar: "القاهرة" },
  country: { en: "Egypt", ar: "مصر" },
};

const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;
type PrayerName = (typeof PRAYER_ORDER)[number];

const getCurrentPrayerPeriod = (times: PrayerTimings | null): PrayerName | null => {
  if (!times) return null;

  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();

  const prayers = PRAYER_ORDER.map((name) => {
    const [hours, minutes] = (times[name] as string).split(":").map(Number);
    return { name, time: hours * 60 + minutes };
  }).sort((a, b) => a.time - b.time);

  const passed = prayers.filter((p) => p.time <= current);
  if (passed.length > 0) {
    return passed[passed.length - 1].name;
  }

  return "Isha";
};

export function usePostSalahAzkarReset() {
  const { language } = useLanguage();
  const isArabic = language === "ar";
  const { resetCategory } = useZekrCounter();

  const [address, setAddress] = useState<{
    city: { en: string; ar: string };
    country: { en: string; ar: string };
  }>(DEFAULT_ADDRESS);

  useEffect(() => {
    const saved = readJSON<{ en: string; ar: string } | null>(
      STORAGE_KEYS.selectedGovernorate,
      null,
    );
    if (saved) {
      setAddress({
        city: saved,
        country: DEFAULT_ADDRESS.country,
      });
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const saved = readJSON<{ en: string; ar: string } | null>(
        STORAGE_KEYS.selectedGovernorate,
        null,
      );
      if (saved) {
        setAddress({
          city: saved,
          country: DEFAULT_ADDRESS.country,
        });
      }
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const date = new Date().toLocaleDateString("en-GB").replace(/\//g, "-");

  const { rawPrayerTimes } = usePrayerTimes({
    address,
    date,
    language: isArabic ? "ar" : "en",
  });

  useEffect(() => {
    if (typeof window === "undefined" || !rawPrayerTimes) return;

    const check = () => {
      const period = getCurrentPrayerPeriod(rawPrayerTimes);
      if (!period) return;

      const currentDate = new Date()
        .toLocaleDateString("en-GB")
        .replace(/\//g, "-");
      const marker = `${currentDate}:${period}`;
      const lastReset = readString(STORAGE_KEYS.postSalahResetMarker);
      if (lastReset !== marker) {
        resetCategory(POST_SALAH_CATEGORY);
        writeString(STORAGE_KEYS.postSalahResetMarker, marker);
      }
    };

    check();
    const interval = setInterval(check, 60000);
    return () => clearInterval(interval);
  }, [rawPrayerTimes, resetCategory]);
}
