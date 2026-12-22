"use client";

import { IconX } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { openOfflineSettings } from "@/lib/offline/settings";

export default function OfflineDownloadBanner() {
  const { t } = useTranslation();
  const {
    statusReady,
    quranDownloaded,
    bannerDismissed,
    dismissBanner,
  } = useOffline();

  if (!statusReady || quranDownloaded || bannerDismissed) return null;

  return (
    <div
      data-offline-banner=""
      className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.75rem)] z-[180] px-3 lg:bottom-4"
    >
      <div className="surface-panel mx-auto flex max-w-3xl items-start gap-2 border-primary/20 px-3 py-2.5 shadow-2xl sm:px-4">
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-foreground sm:text-sm">
          {t("offline.bannerTextBefore")}{" "}
          <button
            type="button"
            onClick={() => openOfflineSettings()}
            className="inline p-0 font-semibold text-primary underline decoration-2 underline-offset-2 transition-colors hover:text-primary/80"
          >
            {t("offline.bannerLink")}
          </button>
          {t("offline.bannerTextAfter")}
        </p>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label={t("offline.bannerDismiss")}
          title={t("offline.bannerDismiss")}
          className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <AppIcon icon={IconX} className="text-sm" />
        </button>
      </div>
    </div>
  );
}
