"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useLanguage } from "@/context/general/LanguageContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  QURAN_ESTIMATE_MB,
  formatOfflineBytes,
} from "@/lib/offline/constants";

type ConfirmAction = "removeQuran" | "clearCaches" | null;

export default function OfflineSettingsPanel() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    isOnline,
    quranDownloaded,
    downloadState,
    progress,
    downloadError,
    percent,
    startDownload,
    cancelDownload,
    removeQuranDownload,
    clearOfflineCaches,
    refreshQuranStatus,
    refreshConnectionStatus,
  } = useOffline();

  const [storage, setStorage] = useState<{
    usage: number | null;
    quota: number | null;
  }>({ usage: null, quota: null });
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const refreshStorage = useCallback(async () => {
    try {
      const estimate = await navigator.storage?.estimate?.();
      setStorage({
        usage: typeof estimate?.usage === "number" ? estimate.usage : null,
        quota: typeof estimate?.quota === "number" ? estimate.quota : null,
      });
    } catch {
      setStorage({ usage: null, quota: null });
    }
  }, []);

  useEffect(() => {
    void refreshConnectionStatus();
    void refreshQuranStatus();
    void refreshStorage();
    const connectionTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshConnectionStatus();
      }
    }, 3000);
    return () => window.clearInterval(connectionTimer);
  }, [refreshConnectionStatus, refreshQuranStatus, refreshStorage]);

  useEffect(() => {
    void refreshStorage();
  }, [quranDownloaded, downloadState, refreshStorage]);

  const handleConfirm = async () => {
    const action = confirmAction;
    if (!action) return;
    setConfirmAction(null);
    if (action === "removeQuran") {
      await removeQuranDownload();
    } else {
      await clearOfflineCaches();
    }
    await refreshStorage();
  };

  const storageUsed =
    storage.usage === null
      ? t("offline.unavailable")
      : formatOfflineBytes(storage.usage, language);
  const storageAvailable =
    storage.quota === null
      ? t("offline.unavailable")
      : formatOfflineBytes(
          Math.max(0, storage.quota - (storage.usage ?? 0)),
          language,
        );

  const isDownloading = downloadState === "downloading";
  const canResume =
    !quranDownloaded && (downloadState === "paused" || downloadState === "error");
  const showProgress =
    isDownloading || (canResume && progress.completed > 0);

  const statusLabel = quranDownloaded
    ? t("offline.downloaded")
    : isDownloading
      ? `${t("offline.downloading")} ${percent}%`
      : canResume
        ? `${t("offline.paused")} ${percent}%`
        : t("offline.notDownloaded");

  return (
    <div className="space-y-6" data-offline-settings="">
      <section>
        <h3 className="mb-3 text-sm font-semibold text-foreground">
          {t("offline.statusTitle")}
        </h3>
        <div className="surface-card divide-y divide-border/60 text-sm">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-muted-foreground">
              {t("offline.onlineStatus")}
            </span>
            <span
              className={`font-semibold ${
                isOnline ? "text-primary" : "text-destructive"
              }`}
            >
              {isOnline ? t("offline.online") : t("offline.offline")}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-muted-foreground">
              {t("offline.storageUsed")}
            </span>
            <span className="font-semibold text-foreground">{storageUsed}</span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-muted-foreground">
              {t("offline.storageAvailable")}
            </span>
            <span className="font-semibold text-foreground">
              {storageAvailable}
            </span>
          </div>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-foreground">
          {t("offline.contentTitle")}
        </h3>
        <div className="surface-card space-y-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {t("offline.quranTitle")}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("offline.downloadEstimate", {
                  size: QURAN_ESTIMATE_MB,
                })}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-center gap-2">
              <span className="text-xs font-semibold text-primary">
                {statusLabel}
              </span>
              {quranDownloaded ? null : isDownloading ? (
                <Button variant="outline" size="sm" onClick={cancelDownload}>
                  {t("offline.cancel")}
                </Button>
              ) : canResume ? (
                <Button
                  size="sm"
                  onClick={startDownload}
                  disabled={!isOnline}
                >
                  {t("offline.resume")}
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={startDownload}
                  disabled={!isOnline}
                >
                  {t("offline.download")}
                </Button>
              )}
            </div>
          </div>

          {showProgress ? (
            <div className="space-y-1.5">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label={t("offline.progress", { percent })}
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {t("offline.progress", { percent })}
              </p>
            </div>
          ) : null}

          {downloadError ? (
            <p
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {downloadError === "online"
                ? t("offline.onlineRequiredForDownload")
                : t("offline.downloadFailed")}
            </p>
          ) : null}

          {!isOnline && !quranDownloaded && !isDownloading ? (
            <p className="text-xs text-muted-foreground">
              {t("offline.onlineRequiredForDownload")}
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <h3 className="mb-3 text-sm font-semibold text-destructive">
          {t("offline.dangerZone")}
        </h3>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {quranDownloaded ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction("removeQuran")}
              className="border-destructive/30 text-destructive hover:border-destructive/50 hover:text-destructive"
            >
              {t("offline.removeQuran")}
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmAction("clearCaches")}
            className="border-destructive/30 text-destructive hover:border-destructive/50 hover:text-destructive"
          >
            {t("offline.clearCaches")}
          </Button>
        </div>
      </section>

      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={t(
          confirmAction === "clearCaches"
            ? "offline.clearCachesConfirmTitle"
            : "offline.removeQuranConfirmTitle",
        )}
        description={t(
          confirmAction === "clearCaches"
            ? "offline.clearCachesConfirmDescription"
            : "offline.removeQuranConfirmDescription",
        )}
        size="sm"
        closeLabel={t("common.close")}
      >
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmAction(null)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => void handleConfirm()}
          >
            {t(
              confirmAction === "clearCaches"
                ? "offline.clearConfirm"
                : "offline.removeConfirm",
            )}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
