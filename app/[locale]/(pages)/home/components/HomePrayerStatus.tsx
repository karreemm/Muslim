"use client";

import { useEffect, useMemo, useState } from "react";

import { useLanguage } from "@/context/general/LanguageContext";
import { egyptianGovernorates } from "@/constants/egyptianGovernorates";
import {
  useNextPrayer,
  usePrayerTimes,
  type LocationData,
} from "@/hooks/prayerTimes";
import { useTranslation } from "@/hooks/general/useTranslation";
import { findNearestGovernorate } from "@/lib/location";
import {
  DEFAULT_GOVERNORATE,
  readPrayerLocationPreference,
  type Governorate,
} from "@/lib/services/prayerTimes/prayerTimesStorage";
import { getDateKeyInTimeZone } from "@/lib/services/prayerTimes/calculatePrayerTimes";
import { STORAGE_KEYS, readJSON } from "@/lib/storage";

const PRAYER_KEYS = [
  "Fajr",
  "Sunrise",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
] as const;

const PRAYER_NAMES = {
  en: ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"],
  ar: ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"],
};

function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo";
  } catch {
    return "Africa/Cairo";
  }
}

function resolveSavedLocation(): LocationData | null {
  const preference = readPrayerLocationPreference();
  const deviceTimeZone = getDeviceTimeZone();

  if (preference?.mode === "gps") {
    const nearest = findNearestGovernorate({
      latitude: preference.latitude,
      longitude: preference.longitude,
    });
    return {
      latitude: nearest?.latitude ?? preference.latitude,
      longitude: nearest?.longitude ?? preference.longitude,
      timeZone: deviceTimeZone,
    };
  }

  let governorate: Governorate = DEFAULT_GOVERNORATE;
  if (preference?.mode === "governorate") {
    governorate = preference.governorate;
  } else {
    const stored = readJSON<Governorate>(
      STORAGE_KEYS.selectedGovernorate,
      DEFAULT_GOVERNORATE,
    );
    if (stored && typeof stored.en === "string" && typeof stored.ar === "string") {
      governorate = stored;
    }
  }

  const meta = egyptianGovernorates.find(
    (item) => item.en === governorate.en,
  );
  if (!meta) return null;

  return {
    city: governorate,
    country: { en: "Egypt", ar: "مصر" },
    latitude: meta.latitude,
    longitude: meta.longitude,
    timeZone: "Africa/Cairo",
  };
}

export default function HomePrayerStatus() {
  const { language } = useLanguage();
  const isArabic = language === "ar";
  const { t } = useTranslation();
  const [address, setAddress] = useState<LocationData | null>(null);
  const [date, setDate] = useState("");

  useEffect(() => {
    const resolved = resolveSavedLocation();
    if (!resolved) return;
    setAddress(resolved);

    const timeZone = resolved.timeZone || "Africa/Cairo";
    const syncDate = () => {
      setDate(getDateKeyInTimeZone(timeZone));
    };
    syncDate();

    const interval = window.setInterval(syncDate, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") syncDate();
    };
    window.addEventListener("focus", syncDate);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncDate);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const { prayerTimes, rawPrayerTimes, tomorrowFajr } = usePrayerTimes({
    address,
    date,
    language,
  });
  const {
    nextPrayer,
    currentPrayer,
    isCurrentWindow,
    timeRemaining,
    elapsedTime,
  } = useNextPrayer(rawPrayerTimes, tomorrowFajr);

  const prayerNames = PRAYER_NAMES[isArabic ? "ar" : "en"];

  const summary = useMemo(() => {
    if (!prayerTimes) return null;

    const showCurrent = isCurrentWindow && currentPrayer !== null;
    const activePrayer = showCurrent ? currentPrayer : nextPrayer;
    if (!activePrayer) return null;
    const index = PRAYER_KEYS.indexOf(activePrayer);
    if (index < 0) return null;

    return {
      label: prayerNames[index],
      timerLabel: t(
        showCurrent ? "prayerTimes.startedFrom" : "prayerTimes.remaining",
      ),
      timerValue: showCurrent ? elapsedTime : timeRemaining,
    };
  }, [
    currentPrayer,
    elapsedTime,
    isCurrentWindow,
    nextPrayer,
    prayerNames,
    prayerTimes,
    t,
    timeRemaining,
  ]);

  if (!summary) return null;

  return (
    <div
      data-home-prayer-status=""
      className="surface-card mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
    >
      <span className="text-lg font-bold text-foreground sm:text-xl">
        {summary.label}
      </span>

      <div className="inline-flex items-center gap-2 text-xs font-medium text-primary sm:text-sm">
        <span>{summary.timerLabel}:</span>
        <span dir="ltr" className="font-bold tabular-nums">
          {summary.timerValue}
        </span>
      </div>
    </div>
  );
}
