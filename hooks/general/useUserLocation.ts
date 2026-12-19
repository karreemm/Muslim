"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isValidCoordinates, type Coordinates } from "@/lib/qibla";
import {
  reverseGeocode,
  type LocalizedPlaceName,
} from "@/lib/services/location/reverseGeocode";

export type LocationSource = "gps" | "ip" | "manual";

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
  /** Locality and city joined for display (no governorate or country). */
  name?: LocalizedPlaceName;
  city?: LocalizedPlaceName;
  country?: LocalizedPlaceName;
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

/** Restores a previously stored location without triggering geolocation again. */
export function restoreUserLocation(location: UserLocation | null): void {
  setCachedLocation(location);
}

export interface UseUserLocationReturn {
  location: UserLocation | null;
  locationStatus: LocationStatus;
  locationError: LocationErrorCode | null;

  isResolvingLocationName: boolean;
  requestLocation: (options?: { fallbackToIp?: boolean }) => void;
  setManualLocation: (latitude: number, longitude: number) => boolean;
}

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0,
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
  const [isResolvingLocationName, setIsResolvingLocationName] = useState(false);

  const mountedRef = useRef(true);
  const locationRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestLocation = useCallback(
    (options?: { fallbackToIp?: boolean }) => {
      const fallbackToIp = options?.fallbackToIp !== false;
      if (typeof window === "undefined" || typeof navigator === "undefined") {
        return;
      }

      const requestId = locationRequestIdRef.current + 1;
      locationRequestIdRef.current = requestId;
      setLocationStatus("requesting");
      setLocationError(null);
      setIsResolvingLocationName(false);

      const isCurrentRequest = () =>
        mountedRef.current && requestId === locationRequestIdRef.current;

      const runIpFallback = (
        fallbackStatus: LocationStatus,
        fallbackError: LocationErrorCode,
      ) => {
        if (!fallbackToIp) {
          setLocationStatus(fallbackStatus);
          setLocationError(fallbackError);
          return;
        }

        void reverseGeocode()
        .then((place) => {
          if (!isCurrentRequest()) return;

          if (place?.coordinates && isValidCoordinates(place.coordinates)) {
            setCachedLocation({
              latitude: place.coordinates.latitude,
              longitude: place.coordinates.longitude,
              accuracy: null,
              source: "ip",
              name: place.name,
              city: place.city,
              country: place.country,
            });
            setLocationStatus("available");
            setLocationError(null);
            return;
          }

          setLocationStatus(fallbackStatus);
          setLocationError(fallbackError);
        })
        .catch(() => {
          if (!isCurrentRequest()) return;
          setLocationStatus(fallbackStatus);
          setLocationError(fallbackError);
        });
    };

    if (window.isSecureContext === false) {
      runIpFallback("error", "insecure-context");
      return;
    }

    const geolocation = navigator.geolocation;
    if (!geolocation) {
      runIpFallback("unavailable", "unsupported");
      return;
    }

    try {
      geolocation.getCurrentPosition(
        (position) => {
          if (!isCurrentRequest()) return;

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
            runIpFallback("error", "invalid-coordinates");
            return;
          }

          setCachedLocation(nextLocation);
          setLocationStatus("available");
          setLocationError(null);

          setIsResolvingLocationName(true);
          void reverseGeocode({
            latitude: nextLocation.latitude,
            longitude: nextLocation.longitude,
          })
            .then((place) => {
              if (!isCurrentRequest()) return;
              if (place) {
                setCachedLocation({
                  ...nextLocation,
                  name: place.name,
                  city: place.city,
                  country: place.country,
                });
              }
              setIsResolvingLocationName(false);
            })
            .catch(() => {
              if (isCurrentRequest()) setIsResolvingLocationName(false);
            });
        },
        (error) => {
          if (!isCurrentRequest()) return;
          const mapped = mapGeolocationError(error.code);
          runIpFallback(mapped.status, mapped.error);
        },
        GEOLOCATION_OPTIONS,
      );
    } catch {
      runIpFallback("error", "unknown");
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
      setIsResolvingLocationName(false);
      return true;
    },
    [],
  );

  return {
    location,
    locationStatus,
    locationError,
    isResolvingLocationName,
    requestLocation,
    setManualLocation,
  };
}
