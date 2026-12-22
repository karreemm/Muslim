import { notFound } from "next/navigation";
import { Suspense } from "react";
import RecitationOfflineGate from "@/components/offline/RecitationOfflineGate";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";
import { isLocale, translate } from "@/lib/i18n";
import RecitationClient from "./RecitationClient";

export default async function RecitationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !RECITATION_ENABLED) notFound();

  return (
    <RecitationOfflineGate>
      <Suspense
        fallback={
          <PageShell width="content">
            <PageHeader
              title={translate(locale, "recitation.title")}
              subtitle={translate(locale, "recitation.subtitle")}
            />
            <div className="surface-card p-6 text-center text-sm leading-relaxed text-muted-foreground">
              {translate(locale, "seo.recitation.description")}
            </div>
          </PageShell>
        }
      >
        <RecitationClient />
      </Suspense>
    </RecitationOfflineGate>
  );
}
