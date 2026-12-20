"use client";

import DailyCard from "@/components/daily/DailyCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { DailyCardPayload } from "@/lib/services/daily/dailyContent";

interface DailyDetailProps {
  payload: DailyCardPayload;
  titleKey: "daily.ayahTitle" | "daily.zekrTitle" | "daily.hadithTitle";
}

export default function DailyDetail({ payload, titleKey }: DailyDetailProps) {
  const { t } = useTranslation();

  return (
    <PageShell width="content">
      <div className="flex flex-col gap-6">
        <PageHeader title={t(titleKey)} />
        <DailyCard item={payload} />
      </div>
    </PageShell>
  );
}
