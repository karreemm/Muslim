"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  usePrayerTimes,
  useDateFormatting,
  useNextPrayer,
  type PrayerTimings,
  type FormattedDates,
} from "../../../../hooks/prayerTimes";
import { useUserLocation } from "@/hooks/general/useUserLocation";
import PrayerTimesHeader from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesHeader";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerTimesGrid from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesGrid";
import {
  NextPrayerCardSkeleton,
  PrayerTimesGridSkeleton,
} from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesSkeletons";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import { findNearestGovernorate } from "@/lib/location";
import { PageShell } from "@/components/ui/PageShell";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";

const prayerNames = {
  en: ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"],
  ar: ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"],
};

const prayerKeys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;

interface PrayTimesProps {
  initialTimings?: PrayerTimings | null;
  initialDate?: string;
  initialFormattedDates?: FormattedDates;
}

const PrayerTimes: React.FC<PrayTimesProps> = ({
  initialTimings = null,
  initialDate,
  initialFormattedDates,
}) => {
  const { language } = useLanguage() as { language: "en" | "ar" };
  const { t } = useTranslation();
  const {
    location,
    locationStatus,
    locationError,
    isResolvingLocationName,
    requestLocation,
  } = useUserLocation();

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
  const [, setLocationCheckDone] = useState(false);

  useEffect(() => {
    writeJSON(STORAGE_KEYS.selectedGovernorate, selectedGovernorate);
  }, [selectedGovernorate]);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.permissions?.query !== "function"
    ) {
      setLocationCheckDone(true);
      return;
    }

    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled) return;

        if (
          status.state === "granted" &&
          !manualSelectionRef.current &&
          !location
        ) {
          requestLocation();
        }

        setLocationCheckDone(true);
      })
      .catch(() => {
        // Permission state is unavailable; the explicit action still works.
        if (!cancelled) setLocationCheckDone(true);
      });

    return () => {
      cancelled = true;
    };
  }, [location, requestLocation]);

  const usingDetectedLocation = !!location && location.source !== "manual";
  const nearestGovernorate = useMemo(
    () => (usingDetectedLocation ? findNearestGovernorate(location) : null),
    [location, usingDetectedLocation],
  );
  const activeGovernorate = nearestGovernorate ?? selectedGovernorate;

  const address = useMemo(() => {
    if (usingDetectedLocation && !nearestGovernorate && location) {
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
  }, [
    activeGovernorate,
    location,
    nearestGovernorate,
    usingDetectedLocation,
  ]);

  const { formattedDates, date } = useDateFormatting(
    initialDate,
    initialFormattedDates,
  );
  const {
    prayerTimes,
    rawPrayerTimes,
    error: prayerTimesError,
  } = usePrayerTimes({
    address,
    date,
    language,
    initialTimings,
    initialDate,
  });

  const { nextPrayer, currentPrayer, isCurrentWindow, timeRemaining, elapsedTime } =
    useNextPrayer(rawPrayerTimes);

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
  const detectedLocationName =
    location?.name?.[language] ?? location?.city?.[language] ?? null;
  const locationName = usingDetectedLocation
    ? (detectedLocationName ??
      nearestGovernorate?.[language] ??
      t("prayerTimes.currentLocation"))
    : selectedGovernorate[language];
  // Server-rendered default (Cairo) times are shown immediately; only show
  // skeletons when no times are available yet while location resolves.
  const showSkeletons = !prayerTimes;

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
      <RouteQuote quote={ROUTE_QUOTES.prayer} className="mb-6 mt-0" />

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
        usingDetectedLocation={usingDetectedLocation}
        resolvingLocationName={isResolvingLocationName && !location?.name}
        locationStatus={locationStatus}
        locationError={locationError}
        onRequestLocation={requestLocation}
      />

      {showSkeletons || !prayerTimes ? (
        <>
          <NextPrayerCardSkeleton />
          <PrayerTimesGridSkeleton />
        </>
      ) : (
        <>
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
