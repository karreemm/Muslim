"use client";

import { IconCloudDownload } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { openOfflineSettings } from "@/lib/offline/settings";

export default function QuranOfflineGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isOnline, quranDownloaded, statusReady } = useOffline();
  const { t } = useTranslation();

  if (isOnline || !statusReady || quranDownloaded) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg items-center justify-center px-4 py-16">
      <div className="surface-card w-full p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <AppIcon icon={IconCloudDownload} className="text-2xl" />
        </div>
        <p className="type-card mt-4">{t("offline.quranRequiredTitle")}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("offline.quranRequiredDescription")}
        </p>
        <Button
          className="mt-5"
          onClick={() => openOfflineSettings()}
        >
          {t("offline.openOfflineSettings")}
        </Button>
      </div>
    </div>
  );
}
