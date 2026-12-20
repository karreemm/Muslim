"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import DailyCard from "@/components/daily/DailyCard";
import { useDateFormatting } from "@/hooks/prayerTimes";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  formatDailyZekrId,
  getDailyAyahForDate,
  getDailyHadithForDate,
  getDailyZekrForDate,
  type DailyCardPayload,
  type DailyType,
} from "@/lib/services/daily/dailyContent";
import {
  isHiddenOnDate,
  markHiddenOnDate,
  readDailyHidden,
  writeDailyHidden,
  type DailyHiddenMap,
} from "@/lib/services/daily/dailyHidden";

const TITLE_KEYS = {
  ayah: "daily.ayahTitle",
  zekr: "daily.zekrTitle",
  hadith: "daily.hadithTitle",
} as const;

interface DailySectionProps {
  initialDate: string;
}

export default function DailySection({ initialDate }: DailySectionProps) {
  const { t } = useTranslation();
  const { date } = useDateFormatting(initialDate);
  const [hidden, setHidden] = useState<DailyHiddenMap>({});

  useEffect(() => {
    setHidden(readDailyHidden());
  }, []);

  const cards = useMemo<DailyCardPayload[]>(() => {
    if (!date) return [];
    try {
      return [
        { type: "ayah", ayah: getDailyAyahForDate(date) },
        { type: "zekr", ref: getDailyZekrForDate(date) },
        { type: "hadith", hadith: getDailyHadithForDate(date) },
      ];
    } catch {
      return [];
    }
  }, [date]);

  const hideCard = useCallback(
    (type: DailyType) => {
      setHidden((current) => {
        const next = markHiddenOnDate(current, type, date);
        writeDailyHidden(next);
        return next;
      });
    },
    [date],
  );

  const visibleCards = cards.filter(
    (card) => !isHiddenOnDate(hidden, card.type, date),
  );

  if (!visibleCards.length) return null;

  return (
    <section className="flex flex-col gap-6">
      {visibleCards.map((card) => {
        const key =
          card.type === "ayah"
            ? `ayah-${card.ayah.id}`
            : card.type === "hadith"
              ? `hadith-${card.hadith.id}`
              : `zekr-${formatDailyZekrId(card.ref)}`;

        return (
          <div key={key} className="flex flex-col gap-3">
            <h2 className="type-subsection">{t(TITLE_KEYS[card.type])}</h2>
            <DailyCard
              item={card}
              onHide={() => hideCard(card.type)}
            />
          </div>
        );
      })}
    </section>
  );
}
