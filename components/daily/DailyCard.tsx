"use client";

import type { DailyCardPayload } from "@/lib/services/daily/dailyContent";
import DailyAyahCard from "./DailyAyahCard";
import DailyHadithCard from "./DailyHadithCard";
import DailyZekrCard from "./DailyZekrCard";

interface DailyCardProps {
  item: DailyCardPayload;
  onHide?: () => void;
}

export default function DailyCard({ item, onHide }: DailyCardProps) {
  if (item.type === "ayah") {
    return <DailyAyahCard ayah={item.ayah} onHide={onHide} />;
  }

  if (item.type === "hadith") {
    return <DailyHadithCard hadith={item.hadith} onHide={onHide} />;
  }

  return <DailyZekrCard zekrRef={item.ref} onHide={onHide} />;
}
