"use client";

import RepeatModePanel from "@/components/general/audio-player/RepeatModePanel";
import ReciterPickerList from "@/components/general/audio-player/ReciterPickerList";
import { useTranslation } from "@/hooks/general/useTranslation";
import { STORAGE_KEYS, writeString } from "@/lib/storage";
import {
  RepeatConfig,
  RepeatRangeMode,
  PLAYBACK_SPEED_OPTIONS,
} from "@/components/general/audio-player/types";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  IconAlertTriangle,
  IconArrowUp,
  IconCheck,
  IconDownload,
  IconMicrophone,
  IconRepeat,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface AudioPlayerMobileSheetProps {
  language: string;
  isListenPage: boolean;
  isReadQuranPage: boolean;
  reciterId: string;
  showMobileSheet: boolean;
  setShowMobileSheet: (value: boolean) => void;
  showReciterSheet: boolean;
  setShowReciterSheet: (value: boolean) => void;
  showRepeatSheet: boolean;
  setShowRepeatSheet: (value: boolean) => void;
  showSpeedSheet: boolean;
  setShowSpeedSheet: (value: boolean) => void;
  playbackRate: number;
  setPlaybackRate: (value: number) => void;
  setReciterId: (value: string) => void;
  mobileSheetRef: React.RefObject<HTMLDivElement | null>;
  surahName: string;
  reciterName?: string;
  currentAyahIndex: number;
  totalAyahs: number;
  downloadStatus: "idle" | "downloading" | "success" | "error";
  onJumpToAyah: () => void;
  onDownload: () => void;
  skipMode: "verse" | "15sec";
  setSkipMode: (mode: "verse" | "15sec") => void;
  onStartRepeat: (config: RepeatConfig) => void;
  repeatInitial: {
    startAyah?: number;
    mode?: RepeatRangeMode;
    openEndPicker?: boolean;
  };
}

export default function AudioPlayerMobileSheet({
  language,
  isListenPage,
  isReadQuranPage,
  reciterId,
  showMobileSheet,
  setShowMobileSheet,
  showReciterSheet,
  setShowReciterSheet,
  showRepeatSheet,
  setShowRepeatSheet,
  showSpeedSheet,
  setShowSpeedSheet,
  playbackRate,
  setPlaybackRate,
  setReciterId,
  mobileSheetRef,
  surahName,
  reciterName,
  currentAyahIndex,
  totalAyahs,
  downloadStatus,
  onJumpToAyah,
  onDownload,
  skipMode,
  setSkipMode,
  onStartRepeat,
  repeatInitial,
}: AudioPlayerMobileSheetProps) {
  const { t } = useTranslation();

  const closeSheet = () => {
    setShowMobileSheet(false);
    setShowReciterSheet(false);
    setShowRepeatSheet(false);
    setShowSpeedSheet(false);
  };

  const isSubView = showRepeatSheet || showSpeedSheet || showReciterSheet;

  const goBack = () => {
    setShowReciterSheet(false);
    setShowRepeatSheet(false);
    setShowSpeedSheet(false);
  };

  const title = showRepeatSheet
    ? t("listenQuran.player.repeatMode")
    : showSpeedSheet
      ? t("listenQuran.player.playbackSpeed")
      : showReciterSheet
        ? t("listenQuran.player.reciters")
        : t("readQuran.surahWithName", { name: surahName });

  const description =
    !showRepeatSheet && !showSpeedSheet && !showReciterSheet
      ? reciterName
      : undefined;

  return (
    <BottomSheet
      open={showMobileSheet}
      onClose={closeSheet}
      title={title}
      description={description}
      closeLabel={t("common.close")}
      onBack={isSubView ? goBack : undefined}
      backLabel={t("common.back")}
    >
      <div ref={mobileSheetRef}>
        {showRepeatSheet ? (
          <RepeatModePanel
            language={language}
            totalAyahs={totalAyahs}
            currentAyahIndex={currentAyahIndex}
            initialStartAyah={repeatInitial.startAyah ?? currentAyahIndex + 1}
            initialMode={repeatInitial.mode}
            openEndPicker={repeatInitial.openEndPicker}
            onStart={onStartRepeat}
            onClose={() => setShowRepeatSheet(false)}
            playbackRate={playbackRate}
            onChangePlaybackRate={setPlaybackRate}
          />
        ) : showSpeedSheet ? (
          <div className="scrollbar-none max-h-[65dvh] overflow-y-auto py-1">
            {PLAYBACK_SPEED_OPTIONS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => {
                  setPlaybackRate(speed);
                  setShowSpeedSheet(false);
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
                    className={`text-[10px] text-primary-foreground ${
                      playbackRate === speed ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </div>
                {speed}x
              </button>
            ))}
          </div>
        ) : showReciterSheet ? (
          <ReciterPickerList
            language={language}
            reciterId={reciterId}
            variant="sheet"
            maxHeightClass="max-h-[55dvh]"
            onSelect={(id) => {
              setReciterId(id);
              writeString(STORAGE_KEYS.preferredReciter, id);
              closeSheet();
            }}
          />
        ) : (
          <div>
            <div className="mb-6 grid grid-cols-2 gap-2">
              {isReadQuranPage ? (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToAyah();
                    closeSheet();
                  }}
                  className="flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98]"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground shadow-sm">
                    <AppIcon icon={IconArrowUp} className="text-xs" />
                  </div>
                  <span className="text-xs font-medium text-foreground">
                    {t("listenQuran.player.jumpToAyah")}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setShowRepeatSheet(true)}
                className="col-span-1 flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground shadow-sm">
                  <AppIcon icon={IconRepeat} className="text-xs" />
                </div>
                <span className="text-xs font-medium text-foreground">
                  {t("listenQuran.player.repeatMode")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowSpeedSheet(true)}
                className="col-span-1 flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98]"
              >
                <div className="flex h-8 min-w-8 items-center justify-center rounded-full bg-background px-2 text-xs font-bold tabular-nums text-foreground shadow-sm">
                  {playbackRate}×
                </div>
                <span className="text-xs font-medium text-foreground">
                  {t("listenQuran.player.playbackSpeed")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDownload();
                  closeSheet();
                }}
                disabled={downloadStatus === "downloading"}
                className="col-span-1 flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98] disabled:opacity-50"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground shadow-sm">
                  <AppIcon
                    icon={
                      downloadStatus === "success"
                        ? IconCheck
                        : downloadStatus === "error"
                          ? IconAlertTriangle
                          : IconDownload
                    }
                    className={`text-xs ${
                      downloadStatus === "downloading" ? "animate-bounce" : ""
                    }`}
                  />
                </div>
                <span className="text-xs font-medium text-foreground">
                  {t("listenQuran.player.download")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowReciterSheet(true)}
                disabled={isListenPage}
                className="col-span-1 flex items-center gap-3 rounded-xl bg-muted/50 p-3 text-start transition-colors hover:bg-muted active:scale-[0.98] disabled:opacity-50"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground shadow-sm">
                  <AppIcon icon={IconMicrophone} className="text-xs" />
                </div>
                <span className="text-xs font-medium text-foreground">
                  {t("listenQuran.player.changeReciter")}
                </span>
              </button>
            </div>

            <div className="mt-3 border-t border-border pt-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("listenQuran.player.skipBy")}
                  </p>
                </div>
                <div className="flex flex-1 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSkipMode("verse");
                      closeSheet();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start text-sm text-foreground transition-all hover:bg-muted active:scale-[0.98]"
                  >
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        skipMode === "verse"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/30"
                      }`}
                    >
                      <AppIcon
                        icon={IconCheck}
                        className={`text-[10px] ${
                          skipMode === "verse"
                            ? "text-primary-foreground opacity-100"
                            : "opacity-0"
                        }`}
                      />
                    </div>
                    {t("listenQuran.player.verse")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSkipMode("15sec");
                      closeSheet();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start text-sm text-foreground transition-all hover:bg-muted active:scale-[0.98]"
                  >
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        skipMode === "15sec"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/30"
                      }`}
                    >
                      <AppIcon
                        icon={IconCheck}
                        className={`text-[10px] ${
                          skipMode === "15sec"
                            ? "text-primary-foreground opacity-100"
                            : "opacity-0"
                        }`}
                      />
                    </div>
                    {t("listenQuran.player.seconds")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
