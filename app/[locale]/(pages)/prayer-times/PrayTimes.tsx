"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  usePrayerTimes,
  useDateFormatting,
  useNextPrayer,
} from "../../../../hooks/prayerTimes";
import { useUserLocation } from "@/hooks/general/useUserLocation";
import PrayerTimesHeader from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesHeader";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerTimesGrid from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesGrid";
import Loading from "@/components/general/Loading";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import { findNearestGovernorate } from "@/lib/location";
import { PageShell } from "@/components/ui/PageShell";
import { PageQuote } from "@/components/ui/PageQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";

const prayerNames = {
  en: ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"],
  ar: ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"],
};

const prayerKeys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;

const PrayerTimes: React.FC = () => {
  const { language } = useLanguage() as { language: "en" | "ar" };
  const { t } = useTranslation();
  const { location, locationStatus, locationError, requestLocation } = useUserLocation();

  const [selectedGovernorate, setSelectedGovernorate] = useState<{
    en: string;
    ar: string;
  }>(() =>
    readJSON<{ en: string; ar: string }>(STORAGE_KEYS.selectedGovernorate, {
      en: "Cairo",
      ar: "القاهرة",
    }),
  );
  const manualSelectionRef = useRef(false);

  useEffect(() => {
    writeJSON(STORAGE_KEYS.selectedGovernorate, selectedGovernorate);
  }, [selectedGovernorate]);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.permissions?.query !== "function"
    ) {
      return;
    }

    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (
          !cancelled &&
          status.state === "granted" &&
          !manualSelectionRef.current &&
          !location
        ) {
          requestLocation();
        }
      })
      .catch(() => {
        // Permission state is unavailable; the explicit action still works.
      });

    return () => {
      cancelled = true;
    };
  }, [location, requestLocation]);

  const usingGpsLocation = location?.source === "gps";
  const nearestGovernorate = useMemo(
    () => (usingGpsLocation ? findNearestGovernorate(location) : null),
    [location, usingGpsLocation],
  );
  const activeGovernorate = nearestGovernorate ?? selectedGovernorate;

  const address = useMemo(() => {
    // Outside the supported governorate radius, use the exact GPS point.
    if (usingGpsLocation && !nearestGovernorate && location) {
      return {
        latitude: location.latitude,
        longitude: location.longitude,
      };
    }

    return {
      city: activeGovernorate,
      country: { en: "Egypt", ar: "مصر" },
      latitude: nearestGovernorate?.latitude,
      longitude: nearestGovernorate?.longitude,
    };
  }, [activeGovernorate, location, nearestGovernorate, usingGpsLocation]);

  const { formattedDates, date } = useDateFormatting();
  const {
    prayerTimes,
    rawPrayerTimes,
    loading: prayerTimesLoading,
    error: prayerTimesError,
  } = usePrayerTimes({
    address,
    date,
    language,
  });

  const { nextPrayer, currentPrayer, isCurrentWindow, timeRemaining, elapsedTime } =
    useNextPrayer(rawPrayerTimes);

  if (prayerTimesLoading)
    return (
      <div className="w-full min-h-screen flex flex-col items-center justify-center bg-background">
        <Loading />
      </div>
    );

  if (prayerTimesError)
    return (
      <div className="w-full min-h-screen flex items-center justify-center bg-background">
        <div className="text-center p-8 rounded-2xl bg-destructive/10 border border-destructive/20">
          <p className="text-destructive font-medium">{prayerTimesError}</p>
        </div>
      </div>
    );

  const currentPrayerIndex = currentPrayer ? prayerKeys.indexOf(currentPrayer) : -1;
  const currentPrayerLabel =
    currentPrayerIndex >= 0 ? prayerNames[language][currentPrayerIndex] : undefined;
  const currentPrayerTime =
    currentPrayer && prayerTimes
      ? prayerTimes[currentPrayer as keyof typeof prayerTimes]
      : "--:--";

  const nextPrayerIndex = nextPrayer ? prayerKeys.indexOf(nextPrayer) : -1;
  const nextPrayerLabel =
    nextPrayerIndex >= 0 ? prayerNames[language][nextPrayerIndex] : undefined;
  const nextPrayerTime =
    nextPrayer && prayerTimes
      ? prayerTimes[nextPrayer as keyof typeof prayerTimes]
      : "--:--";

  const showCurrentPrayer = isCurrentWindow && currentPrayer !== null;
  const locationName = usingGpsLocation
    ? (nearestGovernorate?.[language] ?? t("prayerTimes.currentLocation"))
    : selectedGovernorate[language];

  return (
    <PageShell
      className="overflow-x-hidden overflow-y-visible"
      width="medium"
      containerClassName="section-stack"
      decorations={
        <>
          <div className="absolute left-1/4 top-0 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
          <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-accent/5 blur-3xl" />
        </>
      }
    >
      {prayerTimes && (
        <>
          <PrayerTimesHeader
            title={t("prayerTimes.title")}
            language={language}
            selectedGovernorate={selectedGovernorate}
            onGovernorateChange={(governorate) => {
              manualSelectionRef.current = true;
              setSelectedGovernorate(governorate);
            }}
            hijriDate={
              language === "en" ? formattedDates.hijri.en : formattedDates.hijri.ar
            }
            gregorianDate={
              language === "en"
                ? formattedDates.gregorian.en
                : formattedDates.gregorian.ar
            }
            locationName={locationName}
            usingGpsLocation={usingGpsLocation}
            locationStatus={locationStatus}
            locationError={locationError}
            onRequestLocation={requestLocation}
          />

          <PageQuote quote={ROUTE_QUOTES.prayer} />

          <NextPrayerCard
            mode={showCurrentPrayer ? "current" : "next"}
            prayerLabel={showCurrentPrayer ? currentPrayerLabel : nextPrayerLabel}
            prayerTime={showCurrentPrayer ? currentPrayerTime : nextPrayerTime}
            timerValue={showCurrentPrayer ? elapsedTime : timeRemaining}
            titleText={t(
              showCurrentPrayer ? "prayerTimes.currentPrayer" : "prayerTimes.nextPrayer",
            )}
            timerLabel={t(
              showCurrentPrayer ? "prayerTimes.startedFrom" : "prayerTimes.remaining",
            )}
            subtitleText={t("prayerTimes.timeToPray")}
          />

          <PrayerTimesGrid
            language={language}
            title={t("prayerTimes.today")}
            prayerNames={prayerNames[language]}
            prayerKeys={prayerKeys}
            prayerTimes={prayerTimes}
            highlightedPrayer={currentPrayer ?? nextPrayer}
          />
        </>
      )}
    </PageShell>
  );
};

export default PrayerTimes;
