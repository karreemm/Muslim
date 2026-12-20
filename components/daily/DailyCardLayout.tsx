"use client";

import { useEffect, useRef, useState } from "react";
import { IconX } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { DailyType } from "@/lib/services/daily/dailyContent";

export const DAILY_HIDE_SECONDS = 5;

export const dailyActionIconClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border/50 bg-secondary/40 text-foreground transition-all duration-200 hover:border-primary/30 hover:bg-primary hover:text-primary-foreground active:scale-95";

interface DailyCardLayoutProps {
  type: DailyType;
  meta: React.ReactNode;
  children: React.ReactNode;
  actions: React.ReactNode;
  onHide?: () => void;
}

export default function DailyCardLayout({
  type,
  meta,
  children,
  actions,
  onHide,
}: DailyCardLayoutProps) {
  const { t } = useTranslation();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const onHideRef = useRef(onHide);

  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft <= 0) {
      onHideRef.current?.();
      setSecondsLeft(null);
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((current) =>
        current === null ? null : Math.max(0, current - 1),
      );
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  return (
    <article
      data-daily-card={type}
      className="group relative overflow-hidden surface-card p-5 transition-all duration-300 sm:p-6"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">{meta}</div>
          {onHide ? (
            secondsLeft !== null ? (
              <button
                type="button"
                onClick={() => setSecondsLeft(null)}
                className="shrink-0 whitespace-nowrap px-1 py-1 text-xs font-semibold text-destructive transition-colors hover:text-destructive/80 active:scale-95"
                aria-live="polite"
              >
                {t("daily.undoCountdown", { seconds: secondsLeft })}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSecondsLeft(DAILY_HIDE_SECONDS)}
                aria-label={t("daily.hide")}
                title={t("daily.hide")}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-95"
              >
                <AppIcon icon={IconX} className="text-lg" />
              </button>
            )
          ) : null}
        </div>

        {children}

        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border/40 pt-4">
          {actions}
        </div>
      </div>
    </article>
  );
}
