"use client";

import { IconMapPin } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { useTranslation } from "@/hooks/general/useTranslation";

interface PrayerLocationPromptProps {
  onSetLocation: () => void;
  className?: string;
}

export default function PrayerLocationPrompt({
  onSetLocation,
  className,
}: PrayerLocationPromptProps) {
  const { t } = useTranslation();

  return (
    <div
      data-prayer-location-prompt=""
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/15 via-primary/5 to-background p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <AppIcon icon={IconMapPin} className="text-lg" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {t("prayerTimes.locationPromptTitle")}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("prayerTimes.locationPromptDescription")}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onSetLocation}
          className="w-full shrink-0 sm:w-auto"
        >
          {t("prayerTimes.setLocation")}
        </Button>
      </div>
    </div>
  );
}
