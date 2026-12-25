"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { egyptianGovernorates } from "@/constants/egyptianGovernorates";
import {
  clearUserLocationSession,
  restoreUserLocation,
  useUserLocation,
  type LocationErrorCode,
} from "@/hooks/general/useUserLocation";
import {
  findNearestGovernorate,
  type EgyptianGovernorate,
} from "@/lib/location";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import {
  DEFAULT_GOVERNORATE,
  readPrayerLocationPreference,
  writePrayerLocationPreference,
  type Governorate,
} from "@/lib/services/prayerTimes/prayerTimesStorage";

import type { LocationData } from "./usePrayerTimes";

function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo";
  } catch {
    return "Africa/Cairo";
  }
}

function findGovernorateMeta(governorate: Governorate) {
  return egyptianGovernorates.find((item) => item.en === governorate.en);
}

export interface UsePrayerLocationSetupReturn {
  address: LocationData | null;
  initialized: boolean;
  selectedGovernorate: Governorate;
  setSelectedGovernorate: (governorate: Governorate) => void;
  location: ReturnType<typeof useUserLocation>["location"];
  nearestGovernorate: EgyptianGovernorate | null;
  usingDetectedLocation: boolean;
  resolvingLocationName: boolean;
  targetTimeZone: string;
  modalOpen: boolean;
  modalStep: "choose" | "locating";
  modalError: LocationErrorCode | null;
  handleChangeLocation: () => void;
  handleConfirmGovernorate: () => void;
  handleUseMyLocation: () => void;
}

/**
 * Shared prayer-location onboarding and preference flow used by both the
 * Prayer Times page and the Home prayer card.
 */
export function usePrayerLocationSetup(): UsePrayerLocationSetupReturn {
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
  const [initialized, setInitialized] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<"choose" | "locating">("choose");
  const [modalError, setModalError] = useState<LocationErrorCode | null>(null);

  useEffect(() => {
    const stored = readPrayerLocationPreference();
    if (stored?.mode === "governorate") {
      clearUserLocationSession();
      setSelectedGovernorate(stored.governorate);
      writeJSON(STORAGE_KEYS.selectedGovernorate, stored.governorate);
      setLocationReady(true);
      setModalOpen(false);
      setInitialized(true);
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
      setInitialized(true);
      return;
    }

    // Never open the picker or request geolocation automatically. Callers
    // render an in-page prompt until the visitor explicitly opens the picker.
    setModalStep("choose");
    setModalError(null);
    setModalOpen(false);
    setInitialized(true);
  }, []);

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
    () =>
      findGovernorateMeta(activeGovernorate),
    [activeGovernorate],
  );
  const deviceTimeZone = useMemo(() => getDeviceTimeZone(), []);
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

  return {
    address,
    initialized,
    selectedGovernorate,
    setSelectedGovernorate,
    location,
    nearestGovernorate,
    usingDetectedLocation,
    resolvingLocationName: isResolvingLocationName && !location?.name,
    targetTimeZone,
    modalOpen,
    modalStep,
    modalError,
    handleChangeLocation,
    handleConfirmGovernorate,
    handleUseMyLocation,
  };
}
