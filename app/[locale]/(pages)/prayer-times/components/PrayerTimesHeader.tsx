"use client";

import { Loader2, LocateFixed } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLocationDot } from "@fortawesome/free-solid-svg-icons";
import GovernorateSelector from "@/app/[locale]/(pages)/prayer-times/components/GovernorateSelector";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { LocationErrorCode, LocationStatus } from "@/hooks/general/useUserLocation";

interface Governorate {
  en: string;
  ar: string;
}

interface PrayerTimesHeaderProps {
  title: string;
  language: "en" | "ar";
  selectedGovernorate: Governorate;
  onGovernorateChange: (value: Governorate) => void;
  hijriDate: string;
  gregorianDate: string;
  locationName?: string;
  usingGpsLocation: boolean;
  locationStatus: LocationStatus;
  locationError: LocationErrorCode | null;
  onRequestLocation: () => void;
}

const LOCATION_ERROR_KEYS: Record<LocationErrorCode, string> = {
  "permission-denied": "prayerTimes.locationDenied",
  "position-unavailable": "prayerTimes.locationUnavailable",
  timeout: "prayerTimes.locationTimeout",
  unsupported: "prayerTimes.locationUnavailable",
  "insecure-context": "prayerTimes.locationInsecure",
  "invalid-coordinates": "prayerTimes.locationInvalid",
  unknown: "prayerTimes.locationUnavailable",
};

export default function PrayerTimesHeader({
  title,
  language,
  selectedGovernorate,
  onGovernorateChange,
  hijriDate,
  gregorianDate,
  locationName,
  usingGpsLocation,
  locationStatus,
  locationError,
  onRequestLocation,
}: PrayerTimesHeaderProps) {
  const { t } = useTranslation();
  const locationRequesting = locationStatus === "requesting";
  const locationActionVisible =
    locationError !== "insecure-context" && locationError !== "unsupported";

  return (
    <div className="relative z-[800] overflow-visible rounded-3xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-xl lg:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div>
            <h1 className="type-page">{title}</h1>
            <div className="flex items-center gap-3 mt-2">
              <FontAwesomeIcon
                icon={faLocationDot}
                className="text-lg text-muted-foreground"
              />
              {locationRequesting ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>{t("prayerTimes.locating")}</span>
                  <Loader2
                    className="h-4 w-4 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                </div>
              ) : usingGpsLocation ? (
                <span className="max-w-[180px] truncate text-sm font-semibold text-foreground">
                  {locationName}
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <GovernorateSelector
                    selectedGovernorate={selectedGovernorate}
                    onGovernorateChange={onGovernorateChange}
                    language={language}
                  />
                  {locationActionVisible ? (
                    <button
                      onClick={onRequestLocation}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                    >
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t("prayerTimes.useMyLocation")}</span>
                    </button>
                  ) : null}
                </div>
              )}
            </div>
            {locationError && !usingGpsLocation ? (
              <p role="alert" className="mt-2 max-w-md text-xs text-destructive">
                {t(LOCATION_ERROR_KEYS[locationError])}
              </p>
            ) : null}
          </div>
        </div>

        <div className={`flex flex-row md:flex md:flex-col gap-1`}>
          <div className="w-fit flex items-center gap-2 text-sm font-semibold text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
            {hijriDate}
          </div>
          <div className="w-fit flex items-center gap-2 text-sm font-semibold text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-full">
            {gregorianDate}
          </div>
        </div>
      </div>
    </div>
  );
}
