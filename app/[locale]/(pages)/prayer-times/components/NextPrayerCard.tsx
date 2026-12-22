"use client";

import { Fragment } from "react";

import { IconMapPin } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";

interface NextPrayerCardProps {
  mode?: "current" | "next";
  prayerLabel?: string;
  prayerTime: string;
  timerValue: string;
  titleText: string;
  timerLabel: string;
  locationName?: string;
  onChangeLocation?: () => void;
  className?: string;
}

export default function NextPrayerCard({
  mode,
  prayerLabel,
  prayerTime,
  timerValue,
  titleText,
  timerLabel,
  locationName,
  onChangeLocation,
  className,
}: NextPrayerCardProps) {
  return (
    <div
      data-next-prayer-card=""
      data-mode={mode}
      className={cn(
        "relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/15 via-primary/5 to-background p-5 sm:p-6",
        className,
      )}
    >
      <div className="relative flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-muted-foreground sm:text-sm">
            {titleText}
          </span>

          {locationName && onChangeLocation ? (
            <button
              type="button"
              onClick={onChangeLocation}
              className="inline-flex max-w-[65%] items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <AppIcon icon={IconMapPin} className="shrink-0 text-sm" />
              <span className="truncate">{locationName}</span>
            </button>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-2xl font-bold leading-tight text-foreground sm:text-3xl">
              {prayerLabel || "--"}
            </h2>
            <span
              dir="ltr"
              className="text-2xl font-bold tabular-nums text-primary sm:text-3xl"
            >
              {prayerTime}
            </span>
          </div>

          <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm">
            <span>{timerLabel}</span>
            <span
              dir="ltr"
              className="inline-flex items-center gap-2 font-bold tabular-nums text-primary"
              style={{ unicodeBidi: "isolate" }}
            >
              {timerValue
                .split(/\s*:\s*/)
                .filter(Boolean)
                .map((part, index) => (
                  <Fragment key={`${part}-${index}`}>
                    {index > 0 ? <span aria-hidden="true">:</span> : null}
                    <span>{part}</span>
                  </Fragment>
                ))}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
