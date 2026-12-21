"use client";

import { IconCircleCheckFilled } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { surahNames } from "@/constants/quranData";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { toArabicNumber } from "@/utils/helpers";
import type { AyahPosition } from "@/types/khatma";
import type { WirdDayStatus } from "@/lib/wird/wird";

interface WirdInfoBarProps {
  status: WirdDayStatus | null;
}

export function formatAyahRef(
  position: AyahPosition,
  isArabic: boolean,
): string {
  const surah = surahNames.find(
    (item) => item.number === position.surahNumber,
  );
  const name = surah ? (isArabic ? surah.ar : surah.en) : `${position.surahNumber}`;
  const ayah = isArabic
    ? toArabicNumber(position.ayahNumber)
    : String(position.ayahNumber);
  return `${name} ${ayah}`;
}

export default function WirdInfoBar({ status }: WirdInfoBarProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  if (!status) return null;
  const isArabic = language === "ar";

  return (
    <div
      data-khatma-wird-bar=""
      className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-border/50 pt-3 text-center text-xs font-medium text-muted-foreground sm:text-sm"
    >
      {status.completed ? (
        <>
          <AppIcon
            icon={IconCircleCheckFilled}
            className="text-base text-primary"
          />
          <span className="font-semibold text-primary">
            {t("khatmat.todayWirdCompleted")}
          </span>
        </>
      ) : (
        <span>
          <span className="font-semibold text-foreground">
            {t("khatmat.todayWird")}:
          </span>{" "}
          {t("khatmat.wirdRange", {
            start: formatAyahRef(status.start, isArabic),
            end: formatAyahRef(status.end, isArabic),
          })}
        </span>
      )}
    </div>
  );
}
