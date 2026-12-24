"use client";

import {
  IconAlertTriangle,
  IconCloud,
  IconCloudFilled,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import PlayerIconButton from "@/components/general/PlayerIconButton";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  offlineAudioEntryId,
  type OfflineAudioMode,
  type OfflineListenTrackInput,
} from "@/lib/offline/audio";

interface OfflineAudioButtonProps {
  mode: OfflineAudioMode;
  sourceId: string;
  surahNumber: number;
  track?: OfflineListenTrackInput;
  variant?: "icon" | "tile";
  className?: string;
}

function CloudProgressIcon({
  percent,
  className = "",
}: {
  percent: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-[1em] w-[1em] shrink-0 items-center justify-center align-middle ${className}`}
    >
      <AppIcon
        icon={IconCloud}
        className="absolute inset-0 h-full w-full text-primary/35"
      />
      <span
        className="absolute inset-0 overflow-hidden"
        style={{
          clipPath: `inset(${100 - clamped}% 0 0 0)`,
          transition: "clip-path 180ms linear",
        }}
      >
        <AppIcon
          icon={IconCloudFilled}
          className="absolute inset-0 h-full w-full text-primary"
        />
      </span>
    </span>
  );
}

export default function OfflineAudioButton({
  mode,
  sourceId,
  surahNumber,
  track,
  variant = "icon",
  className = "",
}: OfflineAudioButtonProps) {
  const { t } = useTranslation();
  const {
    entries,
    downloads,
    startReadDownload,
    startListenDownload,
    cancelDownload,
  } = useOfflineAudio();

  const entryId = offlineAudioEntryId(mode, sourceId, surahNumber);
  const downloaded = entries.some((entry) => entry.id === entryId);
  const download = downloads[entryId];
  const downloading = download?.status === "downloading";
  const failed = download?.status === "error";
  const percent =
    download && download.total > 0
      ? Math.min(100, Math.round((download.completed / download.total) * 100))
      : 0;

  const label = downloaded
    ? t("listenQuran.player.offlineAvailable")
    : downloading
      ? `${t("listenQuran.player.offlineDownloading")}${
          download && download.total > 0 ? ` ${percent}%` : ""
        }`
      : failed
        ? t("listenQuran.player.offlineError")
        : t("listenQuran.player.offlineDownload");

  const handleClick = () => {
    if (downloaded) return;
    if (downloading) {
      cancelDownload(entryId);
      return;
    }
    if (mode === "ayah") {
      startReadDownload(sourceId, surahNumber);
    } else if (track) {
      startListenDownload(track);
    }
  };

  const icon = downloaded
    ? IconCloudFilled
    : failed
      ? IconAlertTriangle
      : IconCloud;

  const stateClass = downloaded
    ? "text-primary bg-primary/10"
    : downloading
      ? "text-primary"
      : failed
        ? "text-destructive hover:bg-destructive/10"
        : "text-muted-foreground hover:text-primary hover:bg-secondary";

  if (variant === "tile") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        title={label}
        aria-pressed={downloaded}
        aria-busy={downloading || undefined}
        className={`flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98] ${className}`}
      >
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-background shadow-sm ${stateClass}`}
        >
          {downloading ? (
            <CloudProgressIcon percent={percent} className="text-xs" />
          ) : (
            <AppIcon icon={icon} className="text-xs" />
          )}
        </div>
        <span className="min-w-0 flex-1 text-start text-xs font-medium leading-tight text-foreground">
          {downloaded
            ? t("listenQuran.player.offlineAvailable")
            : downloading
              ? `${percent > 0 ? `${percent}%` : t("listenQuran.player.offlineDownloadingShort")}`
              : failed
                ? t("listenQuran.player.offlineRetry")
                : t("listenQuran.player.offlineDownload")}
        </span>
      </button>
    );
  }

  return (
    <PlayerIconButton
      onClick={handleClick}
      tooltip={label}
      ariaLabel={label}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 ${stateClass} ${className}`}
    >
      {downloading ? (
        <CloudProgressIcon percent={percent} className="text-sm" />
      ) : (
        <AppIcon icon={icon} className="text-sm" />
      )}
    </PlayerIconButton>
  );
}
