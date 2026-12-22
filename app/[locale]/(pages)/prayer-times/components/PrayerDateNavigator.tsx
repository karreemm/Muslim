"use client";

import {
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useTranslation } from "@/hooks/general/useTranslation";
import { formatPrayerDateLabels } from "@/lib/prayerDisplay";

interface PrayerDateNavigatorProps {
  dateKey: string;
  language: "en" | "ar";
  isToday: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}

export default function PrayerDateNavigator({
  dateKey,
  language,
  isToday,
  onPrevious,
  onNext,
  onToday,
}: PrayerDateNavigatorProps) {
  const { t } = useTranslation();
  const labels = formatPrayerDateLabels(dateKey, language);
  const PreviousIcon = language === "ar" ? IconChevronRight : IconChevronLeft;
  const NextIcon = language === "ar" ? IconChevronLeft : IconChevronRight;

  return (
    <div className="flex flex-col gap-2">
      <div className="surface-card flex items-center justify-between gap-2 bg-card/80 p-1.5 sm:p-2">
        <button
          type="button"
          onClick={onPrevious}
          aria-label={t("prayerTimes.previousDay")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
        >
          <AppIcon icon={PreviousIcon} className="text-lg" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold text-foreground sm:text-base">
            {labels.gregorian}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {labels.hijri}
          </p>
        </div>

        <button
          type="button"
          onClick={onNext}
          aria-label={t("prayerTimes.nextDay")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
        >
          <AppIcon icon={NextIcon} className="text-lg" />
        </button>
      </div>

      {!isToday ? (
        <button
          type="button"
          onClick={onToday}
          className="mx-auto text-xs font-semibold text-primary transition-colors hover:underline"
        >
          {t("prayerTimes.today")}
        </button>
      ) : null}
    </div>
  );
}
