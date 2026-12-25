"use client";

import { IconMapPin } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useTranslation } from "@/hooks/general/useTranslation";

interface PrayerTimesHeaderProps {
  title: string;
  locationName?: string;
  resolvingLocationName: boolean;
  onChangeLocation: () => void;
}

export default function PrayerTimesHeader({
  title,
  locationName,
  resolvingLocationName,
  onChangeLocation,
}: PrayerTimesHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="flex flex-col gap-1.5 px-1">
      <h1 className="type-page">{title}</h1>
      {locationName ? (
        <button
          type="button"
          onClick={onChangeLocation}
          aria-label={t("prayerTimes.changeLocation")}
          className="inline-flex w-fit max-w-full items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <AppIcon icon={IconMapPin} className="shrink-0 text-base" />
          <span className="truncate">
            {resolvingLocationName
              ? t("prayerTimes.locating")
              : locationName}
          </span>
        </button>
      ) : null}
    </header>
  );
}
