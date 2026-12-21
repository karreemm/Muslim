"use client";

import { useMemo } from "react";

import { useLanguage } from "@/context/general/LanguageContext";
import { useLocalDateKey } from "@/hooks/general/useLocalDateKey";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  addDaysToDateKey,
  diffDateKeys,
  getAggregatedWirdActivity,
  getFirstWirdStartDate,
  parseDateKey,
} from "@/lib/wird/wird";
import type { Khatma } from "@/types/khatma";

interface KhatmaActivityHeatmapProps {
  khatmas: readonly Khatma[];
}

const VISIBLE_WEEKS = 52;
const DISABLED_CLASS = "bg-muted/25";
const LEVEL_CLASSES = [
  "bg-muted/60",
  "bg-primary/20",
  "bg-primary/40",
  "bg-primary/60",
  "bg-primary/85",
];

function levelForPercent(percent: number): number {
  if (percent <= 0) return 0;
  if (percent < 25) return 1;
  if (percent < 50) return 2;
  if (percent < 75) return 3;
  return 4;
}

function dateFromKey(dateKey: string): Date | null {
  return parseDateKey(dateKey);
}

export default function KhatmaActivityHeatmap({
  khatmas,
}: KhatmaActivityHeatmapProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const todayKey = useLocalDateKey();
  const isArabic = language === "ar";
  const localeTag = isArabic ? "ar-EG" : "en-US";

  const data = useMemo(() => {
    if (!todayKey) return null;
    const activeKhatmas = khatmas.filter(
      (khatma) => khatma.wird?.enabled && khatma.wird.startDate,
    );
    const firstDateKey = getFirstWirdStartDate(activeKhatmas);
    if (!firstDateKey) return null;

    const first = dateFromKey(firstDateKey);
    const today = dateFromKey(todayKey);
    if (!first || !today) return null;

    const activity = getAggregatedWirdActivity(activeKhatmas);
    const todaySunday = addDaysToDateKey(todayKey, -today.getUTCDay());
    const windowSunday = addDaysToDateKey(todaySunday, -(VISIBLE_WEEKS - 1) * 7);
    const firstSunday = addDaysToDateKey(firstDateKey, -first.getUTCDay());
    const gridStart =
      diffDateKeys(firstSunday, windowSunday) < 0 ? firstSunday : windowSunday;
    const gridEnd = addDaysToDateKey(todaySunday, 6);

    const weeks: string[][] = [];
    let weekStart = gridStart;
    while (diffDateKeys(weekStart, gridEnd) <= 0) {
      const week: string[] = [];
      for (let day = 0; day < 7; day += 1) {
        week.push(addDaysToDateKey(weekStart, day));
      }
      weeks.push(week);
      weekStart = addDaysToDateKey(weekStart, 7);
    }

    return { firstDateKey, todayKey, activity, weeks };
  }, [khatmas, todayKey]);

  if (!todayKey || !data) return null;

  const weekdayFormatter = new Intl.DateTimeFormat(localeTag, {
    weekday: "short",
    timeZone: "UTC",
  });
  const monthFormatter = new Intl.DateTimeFormat(localeTag, {
    month: "short",
    timeZone: "UTC",
  });
  const dateFormatter = new Intl.DateTimeFormat(localeTag, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const weekdayFor = (index: number) =>
    weekdayFormatter.format(new Date(Date.UTC(2024, 0, 7 + index)));
  const monthLabelForWeek = (week: readonly string[]) => {
    for (const dateKey of week) {
      const date = dateFromKey(dateKey);
      if (date?.getUTCDate() === 1) return monthFormatter.format(date);
    }
    return null;
  };

  return (
    <section
      aria-label={t("khatmat.activityTitle")}
      className="surface-card mb-8 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-card">{t("khatmat.activityTitle")}</h2>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>{t("khatmat.activityLess")}</span>
          {LEVEL_CLASSES.map((className) => (
            <span
              key={className}
              className={`h-2.5 w-2.5 rounded-[3px] ${className}`}
              aria-hidden="true"
            />
          ))}
          <span>{t("khatmat.activityMore")}</span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <div className="inline-flex min-w-max flex-col gap-1" dir="ltr">
          <div className="flex gap-1 ps-10">
            {data.weeks.map((week, weekIndex) => {
              const label = monthLabelForWeek(week);
              return (
                <span
                  key={weekIndex}
                  className="relative h-4 w-3 shrink-0"
                  aria-hidden="true"
                >
                  {label ? (
                    <span className="absolute left-0 top-0 whitespace-nowrap text-xs leading-none text-muted-foreground">
                      {label}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>

          <div className="flex gap-2">
            <div
              className="grid w-8 grid-rows-7 gap-1 text-xs leading-none text-muted-foreground"
              aria-hidden="true"
            >
              {Array.from({ length: 7 }, (_, day) => (
                <span key={day} className="flex h-3 w-8 items-center justify-end">
                  {[1, 3, 5].includes(day) ? weekdayFor(day) : ""}
                </span>
              ))}
            </div>

            <div className="flex gap-1">
              {data.weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="grid grid-rows-7 gap-1">
                  {week.map((dateKey) => {
                    const inRange =
                      diffDateKeys(dateKey, data.firstDateKey) >= 0 &&
                      diffDateKeys(data.todayKey, dateKey) >= 0;
                    const cell = inRange ? data.activity.get(dateKey) : null;
                    const percent = cell?.percent ?? 0;
                    const date = dateFromKey(dateKey);
                    const dateLabel = date
                      ? dateFormatter.format(date)
                      : dateKey;
                    const description = cell
                      ? t("khatmat.activityDayLabel", {
                          date: dateLabel,
                          percent,
                        })
                      : t("khatmat.activityDayEmpty", { date: dateLabel });
                    return (
                      <span
                        key={dateKey}
                        role="img"
                        aria-label={description}
                        title={description}
                        data-activity-date={dateKey}
                        data-activity-disabled={
                          inRange ? undefined : "true"
                        }
                        data-activity-level={
                          inRange ? levelForPercent(percent) : undefined
                        }
                        className={`h-3 w-3 rounded-[3px] transition-colors ${
                          inRange
                            ? LEVEL_CLASSES[levelForPercent(percent)]
                            : DISABLED_CLASS
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
