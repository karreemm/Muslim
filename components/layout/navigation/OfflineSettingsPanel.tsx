"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  IconChevronLeft,
  IconChevronRight,
  IconLoader2,
  IconTrash,
  IconX,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useLanguage } from "@/context/general/LanguageContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { surahNames } from "@/constants/quranData";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  QURAN_ESTIMATE_MB,
  formatOfflineBytes,
} from "@/lib/offline/constants";

type ConfirmAction =
  | { type: "removeQuran" }
  | { type: "removeAudio"; entryId: string; label: string }
  | null;

type AudioMode = "read" | "listen";

function parseAudioDownloadId(id: string): {
  mode: "ayah" | "surah";
  surah: number;
} | null {
  const first = id.indexOf(":");
  const last = id.lastIndexOf(":");
  if (first < 0 || last <= first) return null;
  const mode = id.slice(0, first);
  const surah = Number(id.slice(last + 1));
  if ((mode !== "ayah" && mode !== "surah") || !Number.isFinite(surah)) {
    return null;
  }
  return { mode, surah };
}

export default function OfflineSettingsPanel() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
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
    refreshQuranStatus,
    refreshConnectionStatus,
  } = useOffline();
  const {
    entries: audioEntries,
    downloads: audioDownloads,
    cancelDownload: cancelAudioDownload,
    removeAudioEntry,
  } = useOfflineAudio();

  const [storage, setStorage] = useState<{
    usage: number | null;
    quota: number | null;
  }>({ usage: null, quota: null });
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [audioManagerOpen, setAudioManagerOpen] = useState(false);
  const [audioMode, setAudioMode] = useState<AudioMode>("listen");
  const panelRef = useRef<HTMLDivElement>(null);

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

  const activeAudioDownloads = useMemo(
    () =>
      Object.entries(audioDownloads).filter(
        ([, download]) => download.status === "downloading",
      ),
    [audioDownloads],
  );
  const activeAudioDownloadCount = activeAudioDownloads.length;

  useEffect(() => {
    void refreshStorage();
  }, [
    quranDownloaded,
    downloadState,
    audioEntries.length,
    activeAudioDownloadCount,
    refreshStorage,
  ]);

  useEffect(() => {
    panelRef.current
      ?.closest("[data-settings-tab-scroll]")
      ?.scrollTo({ top: 0 });
  }, [audioManagerOpen, audioMode]);

  const sortedAudioEntries = useMemo(
    () =>
      [...audioEntries].sort(
        (a, b) =>
          a.surah - b.surah ||
          a.reciterNameEn.localeCompare(b.reciterNameEn),
      ),
    [audioEntries],
  );

  const filteredAudioEntries = useMemo(
    () =>
      sortedAudioEntries.filter((entry) =>
        audioMode === "read" ? entry.mode === "ayah" : entry.mode === "surah",
      ),
    [audioMode, sortedAudioEntries],
  );
  const filteredActiveAudioDownloads = useMemo(
    () =>
      activeAudioDownloads.filter(([id]) => {
        const parsed = parseAudioDownloadId(id);
        if (!parsed) return false;
        return audioMode === "read"
          ? parsed.mode === "ayah"
          : parsed.mode === "surah";
      }),
    [activeAudioDownloads, audioMode],
  );

  const confirmCopy = (() => {
    if (!confirmAction) return null;
    switch (confirmAction.type) {
      case "removeQuran":
        return {
          title: t("offline.removeQuranConfirmTitle"),
          description: t("offline.removeQuranConfirmDescription"),
          confirm: t("offline.removeConfirm"),
        };
      case "removeAudio":
        return {
          title: t("offline.audioRemoveConfirmTitle"),
          description: t("offline.audioRemoveConfirmDescription", {
            name: confirmAction.label,
          }),
          confirm: t("offline.removeConfirm"),
        };
    }
  })();

  const handleConfirm = async () => {
    const action = confirmAction;
    if (!action) return;
    setConfirmAction(null);
    if (action.type === "removeQuran") {
      await removeQuranDownload();
    } else {
      await removeAudioEntry(action.entryId);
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
  const storagePercent =
    storage.usage !== null && storage.quota !== null && storage.quota > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((storage.usage / storage.quota) * 100)),
        )
      : null;
  const quranSizeLabel = formatOfflineBytes(
    QURAN_ESTIMATE_MB * 1024 * 1024,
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

  const hasDownloadedAudio =
    sortedAudioEntries.length > 0 || activeAudioDownloadCount > 0;

  const openAudioManager = () => {
    const hasRead = audioEntries.some((entry) => entry.mode === "ayah");
    const hasListen = audioEntries.some((entry) => entry.mode === "surah");
    const activeModes = Object.keys(audioDownloads)
      .map((id) => parseAudioDownloadId(id)?.mode)
      .filter(Boolean);
    const hasActiveRead = activeModes.includes("ayah");
    const hasActiveListen = activeModes.includes("surah");

    if ((hasRead || hasActiveRead) && !(hasListen || hasActiveListen)) {
      setAudioMode("read");
    } else if ((hasListen || hasActiveListen) && !(hasRead || hasActiveRead)) {
      setAudioMode("listen");
    }
    setAudioManagerOpen(true);
  };

  const surahLabel = (name: string) =>
    t("readQuran.surahWithName", { name });
  const reciterLabel = (name: string) =>
    t("offline.audioReciterName", { name });
  const modeLabel = (mode: AudioMode) =>
    t(mode === "read" ? "offline.audioReadMode" : "offline.audioListenMode");

  const ForwardIcon = isArabic ? IconChevronLeft : IconChevronRight;
  const BackIcon = isArabic ? IconChevronLeft : IconChevronRight;

  return (
    <div ref={panelRef} className="space-y-6" data-offline-settings="">
      {audioManagerOpen ? (
        <div className="space-y-4" data-offline-audio-manager="">
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 text-sm font-semibold text-foreground">
              {t("offline.audioTitle")}
            </h3>
            <button
              type="button"
              onClick={() => setAudioManagerOpen(false)}
              data-offline-audio-back=""
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg text-xs font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("offline.audioBack")}
              <AppIcon icon={BackIcon} className="text-sm" />
            </button>
          </div>

          <div
            role="group"
            aria-label={t("offline.audioModesLabel")}
            className="grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-muted/50 p-1"
          >
            {(["read", "listen"] as const).map((mode) => {
              const active = audioMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAudioMode(mode)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                      : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                  }`}
                >
                  {modeLabel(mode)}
                </button>
              );
            })}
          </div>

          <div
            className="surface-card divide-y divide-border/60"
            data-offline-audio-list=""
          >
            {filteredAudioEntries.length === 0 &&
            filteredActiveAudioDownloads.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">
                {hasDownloadedAudio
                  ? t("offline.audioEmptyMode")
                  : t("offline.audioEmpty")}
              </p>
            ) : null}

            {filteredActiveAudioDownloads.map(([id, download]) => {
              const parsed = parseAudioDownloadId(id);
              const surahMeta = parsed
                ? surahNames[parsed.surah - 1]
                : undefined;
              const surahName = surahMeta
                ? isArabic
                  ? surahMeta.ar
                  : surahMeta.en
                : "";
              const downloadPercent =
                download.total > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (download.completed / download.total) * 100,
                      ),
                    )
                  : 0;
              return (
                <div
                  key={`downloading:${id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {surahName
                        ? surahLabel(surahName)
                        : t("offline.audioDownloading")}
                    </p>
                    {downloadPercent > 0 ? (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {downloadPercent}%
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <AppIcon
                      icon={IconLoader2}
                      className="animate-spin text-sm text-primary"
                    />
                    <button
                      type="button"
                      onClick={() => cancelAudioDownload(id)}
                      aria-label={t("offline.cancel")}
                      title={t("offline.cancel")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <AppIcon icon={IconX} className="text-sm" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredAudioEntries.map((entry) => {
              const surahName =
                isArabic ? entry.surahNameAr : entry.surahNameEn;
              const reciterName =
                isArabic ? entry.reciterNameAr : entry.reciterNameEn;
              return (
                <div
                  key={entry.id}
                  data-offline-audio-entry={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {surahLabel(surahName)}
                    </p>
                    <p className="mt-0.5 min-w-0 truncate text-xs text-muted-foreground">
                      {reciterLabel(reciterName)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
                    <span
                      dir="ltr"
                      className="whitespace-nowrap leading-none"
                    >
                      {formatOfflineBytes(entry.bytes, language)}
                    </span>
                    <span aria-hidden="true" className="leading-none text-border">
                      |
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          type: "removeAudio",
                          entryId: entry.id,
                          label: `${surahLabel(surahName)} — ${reciterLabel(reciterName)}`,
                        })
                      }
                      aria-label={t("offline.audioRemoveAria", {
                        name: `${surahLabel(surahName)} — ${reciterLabel(reciterName)}`,
                      })}
                      title={t("offline.audioRemoveAria", {
                        name: `${surahLabel(surahName)} — ${reciterLabel(reciterName)}`,
                      })}
                      className="-ms-1 flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <AppIcon icon={IconTrash} className="text-base" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <section className="surface-card p-5" data-offline-storage="">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {t("offline.storageTitle")}
                </p>
              </div>
              <span
                aria-label={t("offline.onlineStatus")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  isOnline
                    ? "bg-primary/10 text-primary"
                    : "bg-destructive/10 text-destructive"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isOnline ? "bg-primary" : "bg-destructive"
                  }`}
                />
                {isOnline ? t("offline.online") : t("offline.offline")}
              </span>
            </div>

            <div className="mt-4 flex flex-col items-center">
              <div className="relative w-full max-w-[210px]">
                <svg
                  viewBox="0 0 200 112"
                  className="h-auto w-full overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d="M 24 96 A 76 76 0 0 1 176 96"
                    fill="none"
                    stroke="hsl(var(--muted))"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 24 96 A 76 76 0 0 1 176 96"
                    fill="none"
                    stroke="hsl(var(--primary))"
                    strokeWidth="12"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={`${storagePercent ?? 0} 100`}
                    style={{
                      opacity: (storagePercent ?? 0) > 0 ? 1 : 0,
                    }}
                  />
                </svg>
                <div className="absolute inset-x-0 bottom-0 text-center">
                  <p
                    dir="ltr"
                    className="text-3xl font-bold tabular-nums leading-none text-foreground"
                  >
                    {storagePercent === null ? "--" : `${storagePercent}%`}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("offline.storageUsedPercent")}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid w-full grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">
                    {t("offline.storageUsed")}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    {storageUsed}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">
                    {t("offline.storageAvailable")}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
                    {storageAvailable}
                  </p>
                </div>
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
                </div>
                <div className="flex shrink-0 flex-col items-center gap-2">
                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary"
                  >
                    {quranDownloaded ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({ type: "removeQuran" })
                        }
                        className="rounded font-semibold text-destructive transition-colors hover:text-destructive/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {t("offline.deleteQuran")}
                      </button>
                    ) : (
                      <span>{statusLabel}</span>
                    )}
                    <span aria-hidden="true" className="font-normal text-border">
                      |
                    </span>
                    <span className="font-medium text-muted-foreground">
                      {quranSizeLabel}
                    </span>
                  </span>
                  {quranDownloaded ? null : isDownloading ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={cancelDownload}
                    >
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

          <button
            type="button"
            onClick={openAudioManager}
            data-offline-audio-open=""
            className="surface-card flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors hover:border-primary/30 hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="text-sm font-semibold text-foreground">
              {t("offline.audioTitle")}
            </span>
            <AppIcon
              icon={ForwardIcon}
              className="shrink-0 text-base text-muted-foreground"
            />
          </button>
        </>
      )}

      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={confirmCopy?.title ?? ""}
        description={confirmCopy?.description ?? ""}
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
            {confirmCopy?.confirm ?? t("offline.removeConfirm")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
