"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isValidCoordinates, type Coordinates } from "@/lib/qibla";

export type LocationSource = "gps" | "manual";

export type LocationStatus =
  "idle" | "requesting" | "available" | "denied" | "unavailable" | "timeout" | "error";

export type LocationErrorCode =
  | "permission-denied"
  | "position-unavailable"
  | "timeout"
  | "unsupported"
  | "insecure-context"
  | "invalid-coordinates"
  | "unknown";

export type UserLocation = Coordinates & {
  accuracy: number | null;
  source: LocationSource;
};

/**
 * Session-level location cache. It survives client-side locale navigation
 * (which remounts the page) without persisting precise coordinates to disk.
 */
let cachedLocation: UserLocation | null = null;
const locationListeners = new Set<() => void>();

function subscribeToLocation(listener: () => void): () => void {
  locationListeners.add(listener);
  return () => {
    locationListeners.delete(listener);
  };
}

function getLocationSnapshot(): UserLocation | null {
  return cachedLocation;
}

function getServerLocationSnapshot(): UserLocation | null {
  return null;
}

function setCachedLocation(next: UserLocation | null): void {
  cachedLocation = next;
  for (const listener of locationListeners) listener();
}

/** Clears the session location cache, e.g. when the user wants to start over. */
export function clearUserLocationSession(): void {
  setCachedLocation(null);
}

export interface UseUserLocationReturn {
  location: UserLocation | null;
  locationStatus: LocationStatus;
  locationError: LocationErrorCode | null;
  requestLocation: () => void;
  setManualLocation: (latitude: number, longitude: number) => boolean;
}

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 30000,
};

function mapGeolocationError(code: number): {
  status: LocationStatus;
  error: LocationErrorCode;
} {
  if (code === 1) {
    return { status: "denied", error: "permission-denied" };
  }
  if (code === 2) {
    return { status: "unavailable", error: "position-unavailable" };
  }
  if (code === 3) {
    return { status: "timeout", error: "timeout" };
  }
  return { status: "error", error: "unknown" };
}

export function useUserLocation(): UseUserLocationReturn {
  const location = useSyncExternalStore<UserLocation | null>(
    subscribeToLocation,
    getLocationSnapshot,
    getServerLocationSnapshot,
  );
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [locationError, setLocationError] = useState<LocationErrorCode | null>(null);

  const mountedRef = useRef(true);
  const locationRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = useCallback(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      return;
    }

    if (window.isSecureContext === false) {
      setLocationStatus("error");
      setLocationError("insecure-context");
      return;
    }

    const geolocation = navigator.geolocation;
    if (!geolocation) {
      setLocationStatus("unavailable");
      setLocationError("unsupported");
      return;
    }

    const requestId = locationRequestIdRef.current + 1;
    locationRequestIdRef.current = requestId;
    setLocationStatus("requesting");
    setLocationError(null);

    try {
      geolocation.getCurrentPosition(
        (position) => {
          if (!mountedRef.current || requestId !== locationRequestIdRef.current) {
            return;
          }

          const nextLocation: UserLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy:
              Number.isFinite(position.coords.accuracy) && position.coords.accuracy >= 0
                ? position.coords.accuracy
                : null,
            source: "gps",
          };

          if (!isValidCoordinates(nextLocation)) {
            setLocationStatus("error");
            setLocationError("invalid-coordinates");
            return;
          }

          setCachedLocation(nextLocation);
          setLocationStatus("available");
          setLocationError(null);
        },
        (error) => {
          if (!mountedRef.current || requestId !== locationRequestIdRef.current) {
            return;
          }

          const mapped = mapGeolocationError(error.code);
          setLocationStatus(mapped.status);
          setLocationError(mapped.error);
        },
        GEOLOCATION_OPTIONS,
      );
    } catch {
      setLocationStatus("error");
      setLocationError("unknown");
    }
  }, []);

  const setManualLocation = useCallback(
    (latitude: number, longitude: number): boolean => {
      if (!isValidCoordinates({ latitude, longitude })) {
        return false;
      }

      // A pending GPS callback must not overwrite a manual choice.
      locationRequestIdRef.current += 1;

      setCachedLocation({
        latitude,
        longitude,
        accuracy: null,
        source: "manual",
      });
      setLocationStatus("available");
      setLocationError(null);
      return true;
    },
    [],
  );

  return {
    location,
    locationStatus,
    locationError,
    requestLocation,
    setManualLocation,
  };
}
