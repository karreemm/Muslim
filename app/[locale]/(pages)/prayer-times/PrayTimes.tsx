"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  usePrayerTimes,
  useDateFormatting,
  useNextPrayer,
  type PrayerTimings,
} from "../../../../hooks/prayerTimes";
import {
  clearUserLocationSession,
  restoreUserLocation,
  useUserLocation,
  type LocationErrorCode,
} from "@/hooks/general/useUserLocation";
import PrayerTimesHeader from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesHeader";
import PrayerLocationModal from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationModal";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerTimesGrid from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesGrid";
import {
  NextPrayerCardSkeleton,
  PrayerTimesGridSkeleton,
} from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesSkeletons";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import { findNearestGovernorate } from "@/lib/location";
import { egyptianGovernorates } from "@/constants/egyptianGovernorates";
import { calculateDistanceBetween, isValidCoordinates } from "@/lib/qibla";
import {
  DEFAULT_GOVERNORATE,
  readPrayerLocationPreference,
  writePrayerLocationPreference,
  type Governorate,
  type PrayerLocationPreference,
} from "@/lib/services/prayerTimes/prayerTimesStorage";
import { PageShell } from "@/components/ui/PageShell";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";

const prayerNames = {
  en: ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"],
  ar: ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"],
};

const prayerKeys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;

const LOCATION_CHANGE_THRESHOLD_KM = 5;

type GeolocationPermissionState =
  | "granted"
  | "denied"
  | "prompt"
  | "unsupported";

function getGeolocationPermissionState(): Promise<GeolocationPermissionState> {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.permissions?.query !== "function"
  ) {
    return Promise.resolve("unsupported");
  }

  return navigator.permissions
    .query({ name: "geolocation" })
    .then((status) => status.state)
    .catch(() => "unsupported" as const);
}

function checkStoredGpsChanged(
  stored: Extract<PrayerLocationPreference, { mode: "gps" }>,
  onChanged: () => void,
  isCancelled: () => boolean,
): void {
  if (typeof navigator === "undefined" || !navigator.geolocation) return;

  const checkPosition = () => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (isCancelled()) return;
        const current = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        if (!isValidCoordinates(current)) return;

        const distanceKm = calculateDistanceBetween(
          { latitude: stored.latitude, longitude: stored.longitude },
          current,
        );
        if (distanceKm >= LOCATION_CHANGE_THRESHOLD_KM) {
          onChanged();
        }
      },
      () => {
        // Keep using the cached location when the silent check fails.
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 5 * 60 * 1000,
      },
    );
  };

  if (typeof navigator.permissions?.query === "function") {
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (status.state === "granted") checkPosition();
      })
      .catch(() => {
        // Permission API unavailable; do not risk a prompt.
      });
  }
}

const PrayerTimes: React.FC = () => {
  const { language } = useLanguage() as { language: "en" | "ar" };
  const { t } = useTranslation();
  const {
    location,
    locationStatus,
    locationError,
    isResolvingLocationName,
    requestLocation,
  } = useUserLocation();

  const [selectedGovernorate, setSelectedGovernorate] =
    useState<Governorate>(() =>
      readJSON<Governorate>(
        STORAGE_KEYS.selectedGovernorate,
        DEFAULT_GOVERNORATE,
      ),
    );
  const [locationReady, setLocationReady] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<"choose" | "locating">("choose");
  const [modalError, setModalError] = useState<LocationErrorCode | null>(null);

  const startLocating = useCallback(() => {
    setModalStep("locating");
    setModalError(null);
    setModalOpen(true);
    requestLocation({ fallbackToIp: false });
  }, [requestLocation]);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    const stored = readPrayerLocationPreference();
    if (stored?.mode === "governorate") {
      clearUserLocationSession();
      setSelectedGovernorate(stored.governorate);
      writeJSON(STORAGE_KEYS.selectedGovernorate, stored.governorate);
      setLocationReady(true);
      setModalOpen(false);
      return;
    }

    if (stored?.mode === "gps") {
      restoreUserLocation({
        latitude: stored.latitude,
        longitude: stored.longitude,
        accuracy: stored.accuracy ?? null,
        source: "gps",
        ...(stored.name ? { name: stored.name } : {}),
        ...(stored.city ? { city: stored.city } : {}),
        ...(stored.country ? { country: stored.country } : {}),
      });
      setLocationReady(true);
      setModalOpen(false);

      checkStoredGpsChanged(
        stored,
        () => {
          if (isCancelled()) return;
          startLocating();
        },
        isCancelled,
      );

      return () => {
        cancelled = true;
      };
    }

    void getGeolocationPermissionState().then((permission) => {
      if (cancelled) return;
      if (permission === "granted") {
        startLocating();
        return;
      }

      setModalStep("choose");
      setModalError(permission === "denied" ? "permission-denied" : null);
      setModalOpen(true);
    });

    return () => {
      cancelled = true;
    };
  }, [startLocating]);

  useEffect(() => {
    if (!modalOpen || modalStep !== "locating") return;

    if (locationStatus === "available" && location) {
      writePrayerLocationPreference({
        mode: "gps",
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        ...(location.name ? { name: location.name } : {}),
        ...(location.city ? { city: location.city } : {}),
        ...(location.country ? { country: location.country } : {}),
        savedAt: Date.now(),
      });
      setModalOpen(false);
      setModalError(null);
      setLocationReady(true);
      return;
    }

    if (
      locationStatus === "denied" ||
      locationStatus === "unavailable" ||
      locationStatus === "timeout" ||
      locationStatus === "error"
    ) {
      setModalStep("choose");
      setModalError(locationError ?? "unknown");
    }
  }, [location, locationError, locationStatus, modalOpen, modalStep]);

  const handleUseMyLocation = useCallback(() => {
    setModalStep("locating");
    setModalError(null);
    requestLocation({ fallbackToIp: false });
  }, [requestLocation]);

  const handleConfirmGovernorate = useCallback(() => {
    const governorate = selectedGovernorate;
    clearUserLocationSession();
    writeJSON(STORAGE_KEYS.selectedGovernorate, governorate);
    writePrayerLocationPreference({
      mode: "governorate",
      governorate,
      savedAt: Date.now(),
    });
    setModalOpen(false);
    setModalError(null);
    setLocationReady(true);
  }, [selectedGovernorate]);

  const handleChangeLocation = useCallback(() => {
    setModalStep("choose");
    setModalError(null);
    setModalOpen(true);
  }, []);

  const usingDetectedLocation =
    locationReady && !!location && location.source !== "manual";
  const nearestGovernorate = useMemo(
    () => (usingDetectedLocation ? findNearestGovernorate(location) : null),
    [location, usingDetectedLocation],
  );
  const activeGovernorate = nearestGovernorate ?? selectedGovernorate;
  const activeGovernorateMeta = useMemo(
    () => egyptianGovernorates.find((item) => item.en === activeGovernorate.en),
    [activeGovernorate],
  );
  const deviceTimeZone = useMemo(() => {
    try {
      return (
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo"
      );
    } catch {
      return "Africa/Cairo";
    }
  }, []);
  const targetTimeZone = usingDetectedLocation
    ? deviceTimeZone
    : "Africa/Cairo";

  const address = useMemo(() => {
    if (!locationReady) return null;

    if (usingDetectedLocation && !nearestGovernorate && location) {
      return {
        latitude: location.latitude,
        longitude: location.longitude,
        timeZone: targetTimeZone,
      };
    }

    return {
      city: activeGovernorate,
      country: { en: "Egypt", ar: "مصر" },
      latitude: nearestGovernorate?.latitude ?? activeGovernorateMeta?.latitude,
      longitude:
        nearestGovernorate?.longitude ?? activeGovernorateMeta?.longitude,
      timeZone: targetTimeZone,
    };
  }, [
    activeGovernorate,
    activeGovernorateMeta,
    location,
    locationReady,
    nearestGovernorate,
    targetTimeZone,
    usingDetectedLocation,
  ]);

  const { formattedDates, date } = useDateFormatting(
    undefined,
    undefined,
    targetTimeZone,
  );
  const {
    prayerTimes,
    rawPrayerTimes,
    error: prayerTimesError,
    tomorrowFajr,
  } = usePrayerTimes({
    address,
    date,
    language,
  });

  const { nextPrayer, currentPrayer, isCurrentWindow, timeRemaining, elapsedTime } =
    useNextPrayer(rawPrayerTimes, tomorrowFajr);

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
  const showSkeletons = !prayerTimes;

  return (
    <>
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
          onChangeLocation={handleChangeLocation}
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

      <PrayerLocationModal
        isOpen={modalOpen}
        step={modalStep}
        error={modalError}
        language={language}
        selectedGovernorate={selectedGovernorate}
        onGovernorateChange={setSelectedGovernorate}
        onConfirmGovernorate={handleConfirmGovernorate}
        onUseMyLocation={handleUseMyLocation}
      />
    </>
  );
};

export default PrayerTimes;
