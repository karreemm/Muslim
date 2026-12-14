import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingMark } from "@/components/ui/LoadingMark";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";
import { isLocale } from "@/lib/i18n";
import RecitationClient from "./RecitationClient";

export default async function RecitationPage({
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
      <RecitationClient />
    </Suspense>
  );
}
