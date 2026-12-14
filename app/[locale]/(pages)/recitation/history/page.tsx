import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingMark } from "@/components/ui/LoadingMark";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";
import { isLocale } from "@/lib/i18n";
import RecitationHistoryClient from "./RecitationHistoryClient";

export default async function RecitationHistoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !RECITATION_ENABLED) notFound();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <LoadingMark />
        </div>
      }
    >
      <RecitationHistoryClient />
    </Suspense>
  );
}
