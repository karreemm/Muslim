"use client";

import { useTranslation } from "@/hooks/general/useTranslation";
import { IconCurrentLocation, IconMapPin } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface Governorate {
  en: string;
  ar: string;
}

interface PrayerTimesHeaderProps {
  title: string;
  language: "en" | "ar";
  selectedGovernorate: Governorate;
  hijriDate: string;
  gregorianDate: string;
  locationName?: string;
  usingDetectedLocation: boolean;
  resolvingLocationName: boolean;
  onChangeLocation: () => void;
}

export default function PrayerTimesHeader({
  title,
  language,
  selectedGovernorate,
  hijriDate,
  gregorianDate,
  locationName,
  usingDetectedLocation,
  resolvingLocationName,
  onChangeLocation,
}: PrayerTimesHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="relative z-[800] overflow-visible rounded-3xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-xl lg:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div>
            <h1 className="type-page">{title}</h1>
            <div className="flex items-center gap-3 mt-2">
              <AppIcon icon={IconMapPin} className="text-lg text-muted-foreground" />
              {resolvingLocationName ? (
                <span className="text-sm text-muted-foreground">
                  {t("prayerTimes.locating")}
                </span>
              ) : usingDetectedLocation ? (
                <span className="max-w-[280px] truncate text-sm font-semibold text-foreground sm:max-w-[360px]">
                  {locationName}
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-semibold text-foreground">
                    {selectedGovernorate[language]}
                  </span>
                  <button
                    type="button"
                    onClick={onChangeLocation}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
                  >
                    <AppIcon icon={IconCurrentLocation} className="text-xs" />
                    {t("prayerTimes.changeLocation")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-row md:flex md:flex-col gap-1">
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
