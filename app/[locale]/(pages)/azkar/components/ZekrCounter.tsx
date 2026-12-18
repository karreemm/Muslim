"use client";

import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useZekrCounter } from "@/context/features/ZekrCounterContext";
import { toArabicNumber } from "@/utils/helpers";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconCheck, IconPlus } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import { trackEvent } from "@/lib/analytics/client";

interface ZekrCounterProps {
  categoryId: string;
  number: number | string;
  totalCount: number;
}

export default function ZekrCounter({
  categoryId,
  number,
  totalCount,
}: ZekrCounterProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";

  const { getCount, increment, isCompleted } = useZekrCounter();
  const [justTapped, setJustTapped] = useState(false);

  const current = getCount(categoryId, number);
  const completed = isCompleted(categoryId, number, totalCount);
  const completedTrackedRef = useRef(false);
  const progress = Math.min((current / totalCount) * 100, 100);

  useEffect(() => {
    if (completed && !completedTrackedRef.current) {
      completedTrackedRef.current = true;
      trackEvent("zekr_completed", { category: categoryId });
    } else if (!completed) {
      completedTrackedRef.current = false;
    }
  }, [categoryId, completed]);

  const display = (value: number) => (isArabic ? toArabicNumber(value) : `${value}`);

  const handleClick = useCallback(() => {
    if (completed) return;
    increment(categoryId, number, totalCount);
    setJustTapped(true);
    setTimeout(() => setJustTapped(false), 250);
  }, [completed, increment, categoryId, number, totalCount]);

  const circumference = 2 * Math.PI * 8;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={completed}
      className={`group relative flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed ${
        completed
          ? "bg-primary/15 text-primary"
          : "bg-primary/10 text-primary hover:bg-primary/20 active:scale-95"
      }`}
      aria-label={t("common.increaseCount")}
    >
      {!completed && (
        <span className="pointer-events-none absolute inset-0 rounded-xl border-2 border-primary/0 animate-pulse-border" />
      )}

      <div
        className={`relative flex h-5 w-5 shrink-0 items-center justify-center ${
          !completed ? "animate-pulse-ring" : ""
        }`}
      >
        <svg className="h-5 w-5 -rotate-90" viewBox="0 0 20 20" fill="none">
          <circle
            cx="10"
            cy="10"
            r="8"
            stroke="hsl(var(--primary))"
            strokeWidth="1.5"
            opacity="0.15"
          />
          <circle
            cx="10"
            cy="10"
            r="8"
            stroke="hsl(var(--primary))"
            strokeWidth={completed ? 1.5 : 2}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress / 100)}
            className={`transition-all duration-500 ease-out ${
              !completed ? "animate-pulse-stroke" : ""
            } ${completed ? "opacity-100" : "opacity-80"}`}
          />
        </svg>

        <span
          className={`absolute inset-0 flex items-center justify-center ${
            !completed ? "animate-pulse-icon" : ""
          }`}
        >
          <AppIcon
            icon={completed ? IconCheck : IconPlus}
            className={`transition-all duration-300 ${
              completed
                ? "text-xs text-primary"
                : "text-xs text-primary/80 group-hover:text-primary"
            }`}
          />
        </span>
      </div>

      <span className="flex items-baseline gap-1 tabular-nums">
        <span
          className={
            completed ? "text-primary font-bold" : "text-muted-foreground font-normal"
          }
        >
          {display(current)}
        </span>
        <span className="text-muted-foreground/60 text-xs font-normal">
          {t("common.of")}
        </span>
        <span className="text-primary font-bold">{display(totalCount)}</span>
      </span>
    </button>
  );
}
