"use client";

import React, { useState, useRef, useEffect } from "react";
import { STORAGE_KEYS, readString, writeString } from "@/lib/storage";
import { useMp3QuranCatalog } from "@/lib/services/listenQuran/useMp3QuranCatalog";
import { useStarredEditions } from "@/hooks/listenQuran/useStarredEditions";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useListenAudio } from "@/context/features/ListenAudioContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useAudioSession } from "@/context/audio/AudioSessionContext";
import { trackEvent } from "@/lib/analytics/client";
import { useRadioPlayer } from "@/hooks/radio";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { surahNames } from "@/constants/quranData";
import { localizePath } from "@/lib/i18n";
import {
  editionReciterName,
  editionSearchText,
  type Mp3QuranEdition,
} from "@/lib/services/listenQuran/mp3quran";
import {
  listenTrackFromEntry,
  type OfflineAudioEntry,
} from "@/lib/offline/audio";
import { matchesSearchTokens } from "@/utils/helpers";
import { downloadAudioFromUrls } from "@/lib/services/audioDownload";
import { compareReciterNames } from "@/lib/reciters/registry";

import SkipIcon from "@/components/general/audio-player/SkipIcon";
import PlayerProgress from "@/components/player/PlayerProgress";
import PlayerInfo from "@/components/player/PlayerInfo";
import PlayerMobileControls from "@/components/player/PlayerMobileControls";
import PlayerShell from "@/components/player/PlayerShell";
import { BottomSheet } from "@/components/ui/BottomSheet";

import { useSurahData, useAudioPlayer, useSurahDownload } from "@/hooks/listenQuran";
import PlayerIconButton from "@/components/general/PlayerIconButton";
import AudioPlayerProgressBar from "@/components/general/audio-player/AudioPlayerProgressBar";
import AudioPlayerReciterDropdown from "@/components/general/audio-player/AudioPlayerReciterDropdown";
import AudioPlayerMobileSheet from "@/components/general/audio-player/AudioPlayerMobileSheet";
import OfflineAudioButton from "@/components/general/audio-player/OfflineAudioButton";
import RepeatModePanel from "@/components/general/audio-player/RepeatModePanel";
import { useMediaQuery } from "@/hooks/general/useMediaQuery";
import {
  RepeatConfig,
  RepeatRangeMode,
  PlaybackSpeed,
  PLAYBACK_SPEED_OPTIONS,
} from "@/components/general/audio-player/types";
import { toArabicNumber } from "@/utils/helpers";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import {
  IconAlertTriangle,
  IconArrowUp,
  IconCheck,
  IconDotsVertical,
  IconDownload,
  IconLoader2,
  IconMicrophone,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconRepeat,
  IconRotateClockwise2,
  IconSearch,
  IconStarFilled,
  IconVolume,
  IconVolumeOff,
  IconX,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface RepeatPanelInitial {
  startAyah?: number;
  mode?: RepeatRangeMode;
  openEndPicker?: boolean;
}

interface AudioPlayerRefs {
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  micBtnRef: React.RefObject<HTMLButtonElement | null>;
  mobileSheetRef: React.RefObject<HTMLDivElement | null>;
  progressRef: React.RefObject<HTMLInputElement | null>;
  repeatBtnRef: React.RefObject<HTMLButtonElement | null>;
  repeatDropdownRef: React.RefObject<HTMLDivElement | null>;
  speedBtnRef: React.RefObject<HTMLButtonElement | null>;
  speedDropdownRef: React.RefObject<HTMLDivElement | null>;
}

function ListenModePlayer() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const pathname = usePathname();
  const {
    track,
    isPlaying,
    currentTime,
    duration,
    isMuted,
    playbackRate,
    toggle,
    seek,
    skip,
    toggleMute,
    setPlaybackRate,
    stop,
    playTrack,
  } = useListenAudio();
  const { isOnline } = useOffline();
  const offlineAudio = useOfflineAudio();
  const { catalog } = useMp3QuranCatalog();
  const { starredIds, toggleStar } = useStarredEditions();
  const [showReciterMenu, setShowReciterMenu] = useState(false);
  const [reciterQuery, setReciterQuery] = useState("");
  const [mobileView, setMobileView] = useState<
    "home" | "reciter" | "speed" | null
  >(null);
  const [downloadStatus, setDownloadStatus] = useState<
    "idle" | "downloading" | "success" | "error"
  >("idle");
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const reciterMenuRef = useRef<HTMLDivElement>(null);
  const reciterButtonRef = useRef<HTMLButtonElement>(null);
  const onOwnRoute = /\/listen-quran\/reciter\/[^/]+\/[^/]+/.test(pathname);
  const speeds = [0.75, 1, 1.25, 1.5];

  useEffect(() => {
    if (!showReciterMenu) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (reciterMenuRef.current?.contains(target)) return;
      if (reciterButtonRef.current?.contains(target)) return;
      setShowReciterMenu(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowReciterMenu(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showReciterMenu]);

  if (!track) return null;

  const isArabic = language === "ar";
  const surahName = isArabic ? track.surahNameAr : track.surahNameEn;
  const reciterName = isArabic ? track.reciterNameAr : track.reciterNameEn;
  const speedLabel = `${playbackRate}×`;

  const cycleSpeed = () => {
    const index = speeds.indexOf(playbackRate);
    setPlaybackRate(speeds[(index + 1) % speeds.length]);
  };

  type ReciterChoice =
    | { kind: "catalog"; edition: Mp3QuranEdition }
    | { kind: "offline"; entry: OfflineAudioEntry };

  const reciterChoices = (() => {
    if (!isOnline) {
      const entries = offlineAudio
        .getListenEntries(track.surah)
        .filter((entry) =>
          matchesSearchTokens(
            [
              entry.reciterNameAr,
              entry.reciterNameEn,
              entry.rewayaAr ?? "",
              entry.rewayaEn ?? "",
              entry.styleAr ?? "",
              entry.styleEn ?? "",
            ].join(" "),
            reciterQuery,
          ),
        )
        .sort((a, b) => {
          const aName = isArabic ? a.reciterNameAr : a.reciterNameEn;
          const bName = isArabic ? b.reciterNameAr : b.reciterNameEn;
          return (
            compareReciterNames(aName, bName, language) ||
            a.sourceId.localeCompare(b.sourceId)
          );
        });
      return entries.map<ReciterChoice>((entry) => ({
        kind: "offline",
        entry,
      }));
    }
    if (!catalog) return [];
    const starred = new Map(starredIds.map((id, index) => [id, index]));
    return catalog.editions
      .filter((edition) =>
        matchesSearchTokens(editionSearchText(edition), reciterQuery),
      )
      .sort((a, b) => {
        const aStar = starred.get(a.id);
        const bStar = starred.get(b.id);
        if (aStar !== undefined && bStar === undefined) return -1;
        if (aStar === undefined && bStar !== undefined) return 1;
        return (
          compareReciterNames(
            editionReciterName(a, language),
            editionReciterName(b, language),
            language,
          ) || a.id.localeCompare(b.id)
        );
      })
      .map<ReciterChoice>((edition) => ({ kind: "catalog", edition }));
  })();

  const selectReciterChoice = (choice: ReciterChoice) => {
    if (choice.kind === "offline") {
      const cached = listenTrackFromEntry(choice.entry);
      if (cached) playTrack(cached, isPlaying);
      setShowReciterMenu(false);
      return;
    }
    const edition = choice.edition;
    const meta = surahNames[track.surah - 1];
    if (!meta) return;
    playTrack(
      {
        editionId: edition.id,
        surah: track.surah,
        url: `${edition.server.endsWith("/") ? edition.server : `${edition.server}/`}${String(track.surah).padStart(3, "0")}.mp3`,
        reciterNameAr: editionReciterName(edition, "ar"),
        reciterNameEn: editionReciterName(edition, "en"),
        rewayaAr: edition.rewayaAr,
        rewayaEn: edition.rewayaEn,
        styleAr: edition.styleAr,
        styleEn: edition.styleEn,
        surahNameAr: meta.ar,
        surahNameEn: meta.en,
        durationSeconds: edition.durationOverrides?.[String(track.surah)],
      },
      isPlaying,
    );
    setShowReciterMenu(false);
  };

  const handleDownload = async () => {
    if (downloadStatus === "downloading") return;
    setDownloadStatus("downloading");
    try {
      // Full-surah MP3s are fetched directly from the audio CDN in the
      // browser, so no download traffic passes through the app server.
      await downloadAudioFromUrls({
        urls: [track.url],
        fileName: `${track.reciterNameEn}-${String(track.surah).padStart(3, "0")}`,
      });
      setDownloadStatus("success");
      trackEvent("listen_quran_downloaded");
      window.setTimeout(() => setDownloadStatus("idle"), 2_500);
    } catch (error) {
      console.error("ListenPlayer download error:", error);
      setDownloadStatus("error");
      window.setTimeout(() => setDownloadStatus("idle"), 3_000);
    }
  };

  const reciterMenuContent = (
    <div
      className={
        isDesktop
          ? "surface-panel overflow-hidden shadow-2xl"
          : "overflow-hidden"
      }
    >
      <div className="border-b border-border/60 p-2">
        <label className="relative block">
          <span className="absolute inset-y-0 left-3 flex items-center text-foreground/60">
            <AppIcon icon={IconSearch} className="text-sm" />
          </span>
          <input
            type="search"
            value={reciterQuery}
            onChange={(event) => setReciterQuery(event.target.value)}
            placeholder={t("listenQuran.player.searchReciter")}
            aria-label={t("listenQuran.player.searchReciter")}
            className="w-full rounded-2xl bg-card border border-border py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary"
          />
        </label>
      </div>

      <div className="scroll-fade-bottom max-h-72 overflow-y-auto p-1">
        {reciterChoices.map((choice) => {
          const choiceId =
            choice.kind === "catalog"
              ? choice.edition.id
              : choice.entry.sourceId;
          const choiceName =
            choice.kind === "catalog"
              ? editionReciterName(choice.edition, language)
              : isArabic
                ? choice.entry.reciterNameAr
                : choice.entry.reciterNameEn;
          const choiceRewaya =
            choice.kind === "catalog"
              ? isArabic
                ? choice.edition.rewayaAr
                : choice.edition.rewayaEn
              : (isArabic ? choice.entry.rewayaAr : choice.entry.rewayaEn) ?? "";
          const choiceStyle =
            choice.kind === "catalog"
              ? isArabic
                ? choice.edition.styleAr
                : choice.edition.styleEn
              : (isArabic ? choice.entry.styleAr : choice.entry.styleEn) ?? "";
          const starred = starredIds.includes(choiceId);
          return (
            <div
              key={choiceId}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-muted"
            >
              <button
                type="button"
                onClick={() => selectReciterChoice(choice)}
                className="min-w-0 flex-1 text-start"
              >
                <span className="block truncate text-sm text-foreground">
                  {choiceName}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {choiceRewaya}{" "}
                  <span className="font-semibold">({choiceStyle})</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleStar(choiceId)}
                aria-label={
                  starred
                    ? t("listenQuran.catalog.unstar")
                    : t("listenQuran.catalog.star")
                }
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                  starred
                    ? "bg-yellow-500/10 text-yellow-500"
                    : "text-muted-foreground/30 hover:bg-yellow-500/10 hover:text-yellow-500"
                }`}
              >
                <AppIcon icon={IconStarFilled} className="text-sm" />
              </button>
            </div>
          );
        })}

        {reciterChoices.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            {t("listenQuran.player.noReciters")}
          </p>
        ) : null}
      </div>
    </div>
  );

  const reciterMenu =
    isDesktop && showReciterMenu && !onOwnRoute ? (
      <div
        ref={reciterMenuRef}
        className="absolute inset-x-2 bottom-full z-[70] mb-2 overflow-hidden md:inset-x-auto md:end-4 md:w-80"
      >
        {reciterMenuContent}
      </div>
    ) : null;

  return (
    <>
      <PlayerShell
      info={{
        title: t("readQuran.surahWithName", { name: surahName }),
        subtitle: t("listenQuran.player.reciterTitle", { name: reciterName }),
        href: localizePath(
          language,
          `/listen-quran/reciter/${track.editionId}/${track.surah}`,
        ),
        subtitleHref: localizePath(language, `/listen-quran/reciter/${track.editionId}`),
      }}
      progress={
        <PlayerProgress currentTime={currentTime} duration={duration} onSeek={seek} />
      }
      desktopTransport={
        <>
          <PlayerIconButton
            onClick={() => skip(-15)}
            tooltip={t("listenQuran.player.back15", { seconds: 15 })}
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-all hover:bg-secondary hover:text-primary hover:scale-110"
          >
            <SkipIcon direction="backward" className="h-6 w-6" />
          </PlayerIconButton>

          <PlayerIconButton
            onClick={toggle}
            tooltip={
              isPlaying ? t("listenQuran.player.pause") : t("listenQuran.player.play")
            }
            className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:scale-105"
          >
            <AppIcon
              icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
              className="text-xl"
            />
          </PlayerIconButton>

          <PlayerIconButton
            onClick={() => skip(15)}
            tooltip={t("listenQuran.player.forward15", { seconds: 15 })}
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-all hover:bg-secondary hover:text-primary hover:scale-110"
          >
            <SkipIcon direction="forward" className="h-6 w-6" />
          </PlayerIconButton>
        </>
      }
      desktopActions={
        <>
          <PlayerIconButton
            onClick={toggleMute}
            tooltip={
              isMuted ? t("listenQuran.player.unmute") : t("listenQuran.player.mute")
            }
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${isMuted ? "text-destructive bg-destructive/10" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
          >
            <AppIcon icon={isMuted ? IconVolumeOff : IconVolume} className="text-sm" />
          </PlayerIconButton>

          <button
            type="button"
            onClick={cycleSpeed}
            aria-label={t("listenQuran.player.playbackSpeed")}
            className="h-9 px-2.5 mt-1 min-w-[2.5rem] rounded-full flex items-center justify-center text-base font-bold tabular-nums text-muted-foreground transition-all duration-200 hover:text-primary hover:bg-secondary hover:scale-110"
          >
            {playbackRate}×
          </button>

          <OfflineAudioButton
            mode="surah"
            sourceId={track.editionId}
            surahNumber={track.surah}
            track={{
              editionId: track.editionId,
              surah: track.surah,
              url: track.url,
              reciterNameAr: track.reciterNameAr,
              reciterNameEn: track.reciterNameEn,
              rewayaAr: track.rewayaAr,
              rewayaEn: track.rewayaEn,
              styleAr: track.styleAr,
              styleEn: track.styleEn,
              surahNameAr: track.surahNameAr,
              surahNameEn: track.surahNameEn,
              durationSeconds: track.durationSeconds,
            }}
          />

          <PlayerIconButton
            onClick={() => void handleDownload()}
            disabled={downloadStatus === "downloading"}
            tooltip={t("listenQuran.catalog.download")}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${downloadStatus === "success" ? "text-success bg-success/10" : downloadStatus === "error" ? "text-destructive bg-destructive/10" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
          >
            <AppIcon
              icon={
                downloadStatus === "success"
                  ? IconCheck
                  : downloadStatus === "error"
                    ? IconAlertTriangle
                    : downloadStatus === "downloading"
                      ? IconLoader2
                      : IconDownload
              }
              className={`text-sm ${downloadStatus === "downloading" ? "animate-spin" : ""}`}
            />
          </PlayerIconButton>

          <div className="w-px h-5 bg-border mx-1" />

          <PlayerIconButton
            buttonRef={reciterButtonRef}
            onClick={() => setShowReciterMenu((value) => !value)}
            disabled={onOwnRoute}
            tooltip={t("listenQuran.player.changeReciter")}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${showReciterMenu && !onOwnRoute ? "text-primary bg-secondary ring-2 ring-primary/20" : onOwnRoute ? "cursor-not-allowed text-muted-foreground/40" : "text-muted-foreground hover:text-primary hover:bg-secondary"}`}
          >
            <AppIcon icon={IconMicrophone} className="text-sm" />
          </PlayerIconButton>

          {!onOwnRoute ? (
            <>
              <div className="w-px h-5 bg-border mx-1" />
              <PlayerIconButton
                onClick={stop}
                tooltip={t("listenQuran.player.close")}
                className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200 hover:rotate-90 ml-1"
              >
                <AppIcon icon={IconX} className="text-base" />
              </PlayerIconButton>
            </>
          ) : null}
        </>
      }
      mobileControls={{
        onToggle: toggle,
        isPlaying,
        playTooltip: isPlaying
          ? t("listenQuran.player.pause")
          : t("listenQuran.player.play"),
        optionsTooltip: t("listenQuran.player.options"),
        onOptions: () => {
          setShowReciterMenu(false);
          setMobileView("home");
        },
        close: !onOwnRoute
          ? { onClick: stop, tooltip: t("listenQuran.player.close") }
          : undefined,
        back15: {
          onClick: () => skip(-15),
          tooltip: t("listenQuran.player.back15", { seconds: 15 }),
        },
        forward15: {
          onClick: () => skip(15),
          tooltip: t("listenQuran.player.forward15", { seconds: 15 }),
        },
      }}
      mobileMenuOpen={mobileView !== null}
      mobileMenu={
        <BottomSheet
          open={mobileView !== null}
          onClose={() => setMobileView(null)}
          onBack={mobileView === "home" ? undefined : () => setMobileView("home")}
          backLabel={t("common.back")}
          title={
            mobileView === "reciter"
              ? t("listenQuran.player.selectReciter")
              : mobileView === "speed"
                ? t("listenQuran.player.playbackSpeed")
                : t("readQuran.surahWithName", { name: surahName })
          }
          description={
            mobileView === "home"
              ? t("listenQuran.player.reciterTitle", { name: reciterName })
              : undefined
          }
          closeLabel={t("common.close")}
        >
          {mobileView === "home" ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={onOwnRoute}
                onClick={() => setMobileView("reciter")}
                className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <AppIcon icon={IconMicrophone} className="text-base text-muted-foreground" />
                <span className="truncate">
                  {t("listenQuran.player.changeReciter")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloadStatus === "downloading"}
                className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 disabled:opacity-50"
              >
                <AppIcon icon={IconDownload} className="text-base text-muted-foreground" />
                <span className="truncate">{t("listenQuran.catalog.download")}</span>
              </button>

              <OfflineAudioButton
                mode="surah"
                sourceId={track.editionId}
                surahNumber={track.surah}
                track={{
                  editionId: track.editionId,
                  surah: track.surah,
                  url: track.url,
                  reciterNameAr: track.reciterNameAr,
                  reciterNameEn: track.reciterNameEn,
                  rewayaAr: track.rewayaAr,
                  rewayaEn: track.rewayaEn,
                  styleAr: track.styleAr,
                  styleEn: track.styleEn,
                  surahNameAr: track.surahNameAr,
                  surahNameEn: track.surahNameEn,
                  durationSeconds: track.durationSeconds,
                }}
                variant="tile"
              />

              <button
                type="button"
                onClick={() => setMobileView("speed")}
                className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30"
              >
                <span className="min-w-6 text-center text-xs font-bold tabular-nums text-muted-foreground">
                  {speedLabel}
                </span>
                <span className="truncate">
                  {t("listenQuran.player.playbackSpeed")}
                </span>
              </button>
            </div>
          ) : mobileView === "reciter" ? (
            reciterMenuContent
          ) : mobileView === "speed" ? (
            <div className="scrollbar-none max-h-[65dvh] overflow-y-auto py-1">
              {PLAYBACK_SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(speed);
                    setMobileView("home");
                  }}
                  className="mb-1 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start text-sm text-foreground transition-all hover:bg-muted active:scale-[0.98]"
                >
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      playbackRate === speed
                        ? "border-primary bg-primary"
                        : "border-muted-foreground/30"
                    }`}
                  >
                    <AppIcon
                      icon={IconCheck}
                      className={`text-xs text-primary-foreground ${
                        playbackRate === speed ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  </div>
                  {speed}x
                </button>
              ))}
            </div>
          ) : null}
        </BottomSheet>
      }
        floatingMenu={reciterMenu}
      />
    </>
  );
}

export default ListenModePlayer;
