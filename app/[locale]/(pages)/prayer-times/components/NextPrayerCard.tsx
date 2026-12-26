"use client";

import { Fragment } from "react";

import { IconMinus, IconPlus } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";

interface NextPrayerCardProps {
  mode?: "current" | "next";
  prayerLabel?: string;
  timerValue: string;
  titleText: string;
  className?: string;
}

export default function NextPrayerCard({
  mode,
  prayerLabel,
  timerValue,
  titleText,
  className,
}: NextPrayerCardProps) {
  const countsUp = mode === "current";
  return (
    <div
      data-next-prayer-card=""
      data-mode={mode}
      className={cn(
        "relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/15 via-primary/5 to-background p-5 sm:p-6",
        className,
      )}
    >
      <div className="relative flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-xs font-semibold text-muted-foreground sm:text-sm">
            {titleText}
          </span>
          <h2 className="text-lg font-bold leading-tight text-foreground sm:text-xl">
            {prayerLabel || "--"}
          </h2>
        </div>

        <div className="flex items-center gap-2 lg:shrink-0">
          <AppIcon
            icon={countsUp ? IconPlus : IconMinus}
            className="shrink-0 text-lg text-primary sm:text-xl"
          />
          <p
            dir="ltr"
            className="inline-flex w-fit items-center gap-2 text-3xl font-bold tabular-nums text-primary sm:text-4xl"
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
          </p>
        </div>
      </div>
    </div>
  );
}
