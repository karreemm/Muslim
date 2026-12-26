"use client";

import { OfflineNotice } from "@/components/offline/OnlineOnly";
import { Button } from "@/components/ui/Button";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { openOfflineSettings } from "@/lib/offline/settings";

export default function QuranOfflineGate({
  children,
  titleKey = "offline.quranRequiredTitle",
  descriptionKey = "offline.quranRequiredDescription",
}: {
  children: React.ReactNode;
  titleKey?: string;
  descriptionKey?: string;
}) {
  const { isOnline, quranDownloaded, statusReady } = useOffline();
  const { t } = useTranslation();

  if (isOnline || !statusReady || quranDownloaded) {
    return <>{children}</>;
  }

  return (
    <OfflineNotice titleKey={titleKey} descriptionKey={descriptionKey}>
      <Button className="mt-5" onClick={() => openOfflineSettings()}>
        {t("offline.openOfflineSettings")}
      </Button>
    </OfflineNotice>
  );
}
