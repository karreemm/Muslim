"use client";

import React, { useState, useRef, useEffect } from "react";
import { STORAGE_KEYS, readString, writeString } from "@/lib/storage";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useListenAudio } from "@/context/features/ListenAudioContext";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { reciters } from "@/constants/recitersData";
import { surahNames } from "@/constants/quranData";

import SkipIcon from "@/components/general/audio-player/SkipIcon";

import { useSurahData, useAudioPlayer, useSurahDownload } from "@/hooks/listenQuran";
import PlayerIconButton from "@/components/general/PlayerIconButton";
import AudioPlayerProgressBar from "@/components/general/audio-player/AudioPlayerProgressBar";
import AudioPlayerReciterDropdown from "@/components/general/audio-player/AudioPlayerReciterDropdown";
import AudioPlayerMobileSheet from "@/components/general/audio-player/AudioPlayerMobileSheet";
import RepeatModePanel from "@/components/general/audio-player/RepeatModePanel";
import { useMediaQuery } from "@/hooks/general/useMediaQuery";
import {
  RepeatConfig,
  RepeatRangeMode,
  PlaybackSpeed,
  PLAYBACK_SPEED_OPTIONS,
} from "@/components/general/audio-player/types";
import { toArabicNumber } from "@/utils/helpers";
import {
  IconAlertTriangle,
  IconArrowUp,
  IconCheck,
  IconDotsVertical,
  IconDownload,
  IconLoader2,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconRepeat,
  IconShare2,
  IconRotateClockwise2,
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

const ReadAudioPlayer = () => {
  const {
    surahNumber,
    reciterId,
    isPlayerVisible,
    setIsPlayerVisible,
    setActiveAyahIndex,
    setIsPlaying: setContextIsPlaying,
    setReciterId,
    setCurrentAyahTime,
    setCurrentAyahDuration,
    surahQueue,
    playSurah,
    playTrigger,
    playAyahTrigger,
    requestedAyahIndex,
    stopAfterAyahIndex,
    triggerScrollToAyah,
    clearStopAfterAyah,
    repeatConfig,
    isRepeatModeActive,
    startRepeatMode,
    stopRepeatMode,
    hifzRequest,
    clearHifzRequest,
    playbackRate,
    setPlaybackRate,
  } = useQuranAudio();

  const pathname = usePathname();
  const { language } = useLanguage();
  const isListenPage = pathname.includes("/listen-quran/reciter/");
  const isReadQuranPage = pathname.includes("/read-quran");

  const [showReciterDropdown, setShowReciterDropdown] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<
    "idle" | "downloading" | "success" | "error"
  >("idle");
  const [showMobileSheet, setShowMobileSheet] = useState(false);
  const [showReciterSheet, setShowReciterSheet] = useState(false);
  const [showRepeatDropdown, setShowRepeatDropdown] = useState(false);
  const [showRepeatSheet, setShowRepeatSheet] = useState(false);
  const [showSpeedSheet, setShowSpeedSheet] = useState(false);
  const [showSpeedDropdown, setShowSpeedDropdown] = useState(false);
  const [speedDropdownSide, setSpeedDropdownSide] = useState<"left" | "right">("right");
  const [repeatDropdownSide, setRepeatDropdownSide] = useState<"left" | "right">("right");
  const [isMuted, setIsMuted] = useState(false);
  const [skipMode, setSkipMode] = useState<"verse" | "15sec">("verse");

  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [repeatInitial, setRepeatInitial] = useState<RepeatPanelInitial>({});

  useEffect(() => {
    const saved = readString(STORAGE_KEYS.audioSkipMode);
    if (saved === "15sec" || saved === "verse") {
      setSkipMode(saved);
    }
  }, []);

  useEffect(() => {
    writeString(STORAGE_KEYS.audioSkipMode, skipMode);
  }, [skipMode]);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const micBtnRef = useRef<HTMLButtonElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLInputElement>(null);
  const repeatBtnRef = useRef<HTMLButtonElement>(null);
  const repeatDropdownRef = useRef<HTMLDivElement>(null);
  const speedBtnRef = useRef<HTMLButtonElement>(null);
  const speedDropdownRef = useRef<HTMLDivElement>(null);
  const playerRefs: AudioPlayerRefs = {
    dropdownRef,
    micBtnRef,
    mobileSheetRef,
    progressRef,
    repeatBtnRef,
    repeatDropdownRef,
    speedBtnRef,
    speedDropdownRef,
  };

  if (!isPlayerVisible || !surahNumber || !reciterId) return null;

  return (
    <AudioPlayerInner
      surahNumber={surahNumber}
      reciterId={reciterId}
      language={language}
      isListenPage={isListenPage}
      isReadQuranPage={isReadQuranPage}
      showReciterDropdown={showReciterDropdown}
      setShowReciterDropdown={setShowReciterDropdown}
      showMobileSheet={showMobileSheet}
      setShowMobileSheet={setShowMobileSheet}
      showReciterSheet={showReciterSheet}
      setShowReciterSheet={setShowReciterSheet}
      dropdownRef={playerRefs.dropdownRef}
      micBtnRef={playerRefs.micBtnRef}
      mobileSheetRef={playerRefs.mobileSheetRef}
      progressRef={playerRefs.progressRef}
      downloadStatus={downloadStatus}
      setDownloadStatus={setDownloadStatus}
      isMuted={isMuted}
      setIsMuted={setIsMuted}
      setIsPlayerVisible={setIsPlayerVisible}
      setContextIsPlaying={setContextIsPlaying}
      setActiveAyahIndex={setActiveAyahIndex}
      setReciterId={setReciterId}
      setCurrentAyahTime={setCurrentAyahTime}
      setCurrentAyahDuration={setCurrentAyahDuration}
      surahQueue={surahQueue}
      playSurah={playSurah}
      playTrigger={playTrigger}
      playAyahTrigger={playAyahTrigger}
      requestedAyahIndex={requestedAyahIndex}
      stopAfterAyahIndex={stopAfterAyahIndex}
      triggerScrollToAyah={triggerScrollToAyah}
      clearStopAfterAyah={clearStopAfterAyah}
      repeatConfig={repeatConfig}
      isRepeatModeActive={isRepeatModeActive}
      startRepeatMode={startRepeatMode}
      stopRepeatMode={stopRepeatMode}
      hifzRequest={hifzRequest}
      clearHifzRequest={clearHifzRequest}
      showRepeatDropdown={showRepeatDropdown}
      setShowRepeatDropdown={setShowRepeatDropdown}
      showRepeatSheet={showRepeatSheet}
      setShowRepeatSheet={setShowRepeatSheet}
      showSpeedSheet={showSpeedSheet}
      setShowSpeedSheet={setShowSpeedSheet}
      repeatInitial={repeatInitial}
      setRepeatInitial={setRepeatInitial}
      isDesktop={isDesktop}
      repeatBtnRef={playerRefs.repeatBtnRef}
      repeatDropdownRef={playerRefs.repeatDropdownRef}
      showSpeedDropdown={showSpeedDropdown}
      setShowSpeedDropdown={setShowSpeedDropdown}
      speedBtnRef={playerRefs.speedBtnRef}
      speedDropdownRef={playerRefs.speedDropdownRef}
      speedDropdownSide={speedDropdownSide}
      setSpeedDropdownSide={setSpeedDropdownSide}
      repeatDropdownSide={repeatDropdownSide}
      setRepeatDropdownSide={setRepeatDropdownSide}
      playbackRate={playbackRate}
      setPlaybackRate={setPlaybackRate}
      skipMode={skipMode}
      setSkipMode={setSkipMode}
    />
  );
};

interface InnerProps {
  surahNumber: number;
  reciterId: string;
  language: string;
  isListenPage: boolean;
  isReadQuranPage: boolean;
  showReciterDropdown: boolean;
  setShowReciterDropdown: (v: boolean) => void;
  showMobileSheet: boolean;
  setShowMobileSheet: (v: boolean) => void;
  showReciterSheet: boolean;
  setShowReciterSheet: (v: boolean) => void;
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  micBtnRef: React.RefObject<HTMLButtonElement | null>;
  mobileSheetRef: React.RefObject<HTMLDivElement | null>;
  progressRef: React.RefObject<HTMLInputElement | null>;
  downloadStatus: "idle" | "downloading" | "success" | "error";
  setDownloadStatus: (v: "idle" | "downloading" | "success" | "error") => void;
  isMuted: boolean;
  setIsMuted: (v: boolean) => void;
  setIsPlayerVisible: (v: boolean) => void;
  setContextIsPlaying: (v: boolean) => void;
  setActiveAyahIndex: (v: number) => void;
  setReciterId: (v: string) => void;
  setCurrentAyahTime: (v: number) => void;
  setCurrentAyahDuration: (v: number) => void;
  surahQueue: number[];
  playSurah: (surahNumber: number, reciterId?: string, queue?: number[]) => void;
  playTrigger: number;
  playAyahTrigger: number;
  requestedAyahIndex: number | null;
  stopAfterAyahIndex: number | null;
  triggerScrollToAyah: () => void;
  clearStopAfterAyah: () => void;
  repeatConfig: RepeatConfig | null;
  isRepeatModeActive: boolean;
  startRepeatMode: (config: RepeatConfig) => void;
  stopRepeatMode: () => void;
  hifzRequest: {
    startAyah: number;
    mode: RepeatRangeMode;
    openEndPicker: boolean;
  } | null;
  clearHifzRequest: () => void;
  showRepeatDropdown: boolean;
  setShowRepeatDropdown: (v: boolean) => void;
  showRepeatSheet: boolean;
  setShowRepeatSheet: (v: boolean) => void;
  showSpeedSheet: boolean;
  setShowSpeedSheet: (v: boolean) => void;
  repeatInitial: {
    startAyah?: number;
    mode?: RepeatRangeMode;
    openEndPicker?: boolean;
  };
  setRepeatInitial: (v: {
    startAyah?: number;
    mode?: RepeatRangeMode;
    openEndPicker?: boolean;
  }) => void;
  isDesktop: boolean;
  repeatBtnRef: React.RefObject<HTMLButtonElement | null>;
  repeatDropdownRef: React.RefObject<HTMLDivElement | null>;
  showSpeedDropdown: boolean;
  setShowSpeedDropdown: (v: boolean) => void;
  speedBtnRef: React.RefObject<HTMLButtonElement | null>;
  speedDropdownRef: React.RefObject<HTMLDivElement | null>;
  speedDropdownSide: "left" | "right";
  setSpeedDropdownSide: (v: "left" | "right") => void;
  repeatDropdownSide: "left" | "right";
  setRepeatDropdownSide: (v: "left" | "right") => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  skipMode: "verse" | "15sec";
  setSkipMode: (mode: "verse" | "15sec") => void;
}

const AudioPlayerInner: React.FC<InnerProps> = ({
  surahNumber,
  reciterId,
  language,
  isListenPage,
  isReadQuranPage,
  showReciterDropdown,
  setShowReciterDropdown,
  showMobileSheet,
  setShowMobileSheet,
  showReciterSheet,
  setShowReciterSheet,
  dropdownRef,
  micBtnRef,
  mobileSheetRef,
  progressRef,
  downloadStatus,
  setDownloadStatus,
  isMuted,
  setIsMuted,
  setIsPlayerVisible,
  setContextIsPlaying,
  setActiveAyahIndex,
  setReciterId,
  setCurrentAyahTime,
  setCurrentAyahDuration,
  surahQueue,
  playSurah,
  playTrigger,
  playAyahTrigger,
  requestedAyahIndex,
  stopAfterAyahIndex,
  triggerScrollToAyah,
  clearStopAfterAyah,
  repeatConfig,
  isRepeatModeActive,
  startRepeatMode,
  stopRepeatMode,
  hifzRequest,
  clearHifzRequest,
  showRepeatDropdown,
  setShowRepeatDropdown,
  showRepeatSheet,
  setShowRepeatSheet,
  showSpeedSheet,
  setShowSpeedSheet,
  repeatInitial,
  setRepeatInitial,
  isDesktop,
  repeatBtnRef,
  repeatDropdownRef,
  showSpeedDropdown,
  setShowSpeedDropdown,
  speedBtnRef,
  speedDropdownRef,
  speedDropdownSide,
  setSpeedDropdownSide,
  repeatDropdownSide,
  setRepeatDropdownSide,
  playbackRate,
  setPlaybackRate,
  skipMode,
  setSkipMode,
}) => {
  const { t } = useTranslation();
  const displayNumber = (value: number) =>
    language === "ar" ? toArabicNumber(value) : String(value);
  const { surah, loading } = useSurahData(surahNumber, reciterId);
  const {
    audioPlayer,
    nextAudioPlayer,
    currentAyahIndex,
    totalAyahs,
    next,
    previous,
    skipForward15,
    skipBackward15,
    isFirstAyah,
    isLastAyah,
    isPlaying,
    togglePlayPause,
    currentTime,
    duration,
    handleSliderChange,
    handleSliderMouseDown,
    handleSliderMouseUp,
    formatTime,
    isBuffering,
    currentAyahElapsedTime,
    currentAyahTotalDuration,
    playAyah,
    restart,
    currentRepeatCount,
  } = useAudioPlayer(surah, reciterId, surahNumber, {
    stopAfterAyahIndex,
    repeatConfig,
    isRepeatModeActive,
    onStopRepeat: stopRepeatMode,
    playbackRate,
  });

  const handleTogglePlayPause = () => {
    if (!isPlaying && stopAfterAyahIndex !== null) {
      clearStopAfterAyah();
    }
    togglePlayPause();
  };

  useEffect(() => {
    const handleExternalStop = () => {
      audioPlayer.current?.pause();
      nextAudioPlayer.current?.pause();
      setIsPlayerVisible(false);
    };
    window.addEventListener("quran:stop", handleExternalStop);
    return () => window.removeEventListener("quran:stop", handleExternalStop);
  }, [audioPlayer, nextAudioPlayer, setIsPlayerVisible]);

  const { downloadSurah } = useSurahDownload(surah, surahNumber);

  const surahName =
    surahNumber <= surahNames.length
      ? language === "ar"
        ? surahNames[surahNumber - 1].ar
        : surahNames[surahNumber - 1].en
      : "";
  const currentReciter = reciters.find((r) => r.id === reciterId);
  const reciterName = language === "ar" ? currentReciter?.NameAr : currentReciter?.NameEn;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
        return;
      switch (e.code) {
        case "Space":
          e.preventDefault();
          handleTogglePlayPause();
          break;
        case "ArrowLeft":
          if (e.shiftKey) previous();
          break;
        case "ArrowRight":
          if (e.shiftKey) next();
          break;
        case "KeyM":
          setIsMuted(!isMuted);
          if (audioPlayer.current) audioPlayer.current.muted = !isMuted;
          break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleTogglePlayPause, previous, next, isMuted, audioPlayer]);

  useEffect(() => {
    setContextIsPlaying(isPlaying);
  }, [isPlaying, setContextIsPlaying]);

  useEffect(() => {
    const handleRadioStarted = () => {
      handleClose();
    };
    window.addEventListener("radio:started", handleRadioStarted);
    return () => window.removeEventListener("radio:started", handleRadioStarted);
  }, []);

  useEffect(() => {
    setActiveAyahIndex(currentAyahIndex);
    setCurrentAyahTime(currentAyahElapsedTime);
    setCurrentAyahDuration(currentAyahTotalDuration);
  }, [
    currentAyahIndex,
    currentAyahElapsedTime,
    currentAyahTotalDuration,
    setActiveAyahIndex,
    setCurrentAyahTime,
    setCurrentAyahDuration,
  ]);

  const isFirstTrigger = React.useRef(true);
  useEffect(() => {
    if (isFirstTrigger.current) {
      isFirstTrigger.current = false;
      return;
    }
    restart();
  }, [playTrigger]);

  useEffect(() => {
    if (requestedAyahIndex === null || loading || !surah) return;
    if (requestedAyahIndex < 0 || requestedAyahIndex >= surah.ayahs.length) return;
    playAyah(requestedAyahIndex);
  }, [playAyahTrigger, requestedAyahIndex, loading, surah]);

  useEffect(() => {
    if (!isPlaying && isLastAyah && surahQueue.length > 0) {
      const idx = surahQueue.indexOf(surahNumber);
      if (idx !== -1 && idx < surahQueue.length - 1) {
        const nextSurah = surahQueue[idx + 1];
        setTimeout(() => playSurah(nextSurah, reciterId, surahQueue), 800);
      }
    }
  }, [isPlaying, isLastAyah, surahQueue, surahNumber, playSurah, reciterId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        micBtnRef.current &&
        !micBtnRef.current.contains(e.target as Node)
      ) {
        setShowReciterDropdown(false);
      }
      if (
        repeatDropdownRef.current &&
        !repeatDropdownRef.current.contains(e.target as Node) &&
        repeatBtnRef.current &&
        !repeatBtnRef.current.contains(e.target as Node)
      ) {
        setShowRepeatDropdown(false);
      }
      if (
        speedDropdownRef.current &&
        !speedDropdownRef.current.contains(e.target as Node) &&
        speedBtnRef.current &&
        !speedBtnRef.current.contains(e.target as Node)
      ) {
        setShowSpeedDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [
    dropdownRef,
    micBtnRef,
    setShowReciterDropdown,
    repeatDropdownRef,
    repeatBtnRef,
    setShowRepeatDropdown,
    speedDropdownRef,
    speedBtnRef,
    setShowSpeedDropdown,
  ]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mobileSheetRef.current && !mobileSheetRef.current.contains(e.target as Node)) {
        setShowMobileSheet(false);
        setShowReciterSheet(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [mobileSheetRef]);

  const handleDownload = async () => {
    setDownloadStatus("downloading");
    const result = await downloadSurah();
    setDownloadStatus(result.success ? "success" : "error");
    setTimeout(() => setDownloadStatus("idle"), 3000);
  };

  const handleStartRepeat = (config: RepeatConfig) => {
    startRepeatMode(config);
    playAyah(config.startAyah - 1);
    setShowRepeatDropdown(false);
    setShowMobileSheet(false);
    setShowRepeatSheet(false);
  };

  const handleChangeSpeed = (rate: number) => {
    setPlaybackRate(rate as PlaybackSpeed);
    setShowSpeedDropdown(false);
  };

  const handleCancelRepeat = () => {
    stopRepeatMode();
    playAyah(currentAyahIndex);
  };

  const computeDropdownSide = (
    btn: React.RefObject<HTMLButtonElement | null>,
    width: number,
  ): "left" | "right" => {
    const el = btn.current;
    if (!el || typeof window === "undefined") return "right";
    const rect = el.getBoundingClientRect();
    const margin = 8;
    if (rect.right - width >= margin) return "right";
    if (rect.left + width <= window.innerWidth - margin) return "left";
    return "right";
  };

  const openRepeatPanel = (initial?: RepeatPanelInitial) => {
    setRepeatInitial(
      initial ?? {
        startAyah: currentAyahIndex + 1,
        mode: "custom",
        openEndPicker: false,
      },
    );
    if (isDesktop) {
      setShowRepeatDropdown(true);
      setRepeatDropdownSide(computeDropdownSide(repeatBtnRef, 320));
    } else {
      setShowMobileSheet(true);
      setShowReciterSheet(false);
      setShowRepeatSheet(true);
    }
  };

  useEffect(() => {
    if (!hifzRequest) return;
    openRepeatPanel({
      startAyah: hifzRequest.startAyah,
      mode: hifzRequest.mode,
      openEndPicker: hifzRequest.openEndPicker,
    });
    clearHifzRequest();
  }, [hifzRequest]);

  const progressPercentage =
    duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

  const repeatStatus = (() => {
    if (!repeatConfig) return null;
    const reps =
      repeatConfig.repeatsPerAyah === Infinity ? Infinity : repeatConfig.repeatsPerAyah;
    const repsDisplay = reps === Infinity ? "∞" : String(reps);
    const currentRep =
      reps === Infinity ? currentRepeatCount + 1 : Math.min(currentRepeatCount + 1, reps);
    return { repsDisplay, currentRep };
  })();

  const repeatRange =
    isRepeatModeActive && repeatConfig
      ? { start: repeatConfig.startAyah - 1, end: repeatConfig.endAyah - 1 }
      : null;
  const prevAyahDisabled = repeatRange
    ? currentAyahIndex <= repeatRange.start
    : isFirstAyah;
  const nextAyahDisabled = repeatRange ? currentAyahIndex >= repeatRange.end : isLastAyah;
  const currentAyah = currentAyahIndex + 1;

  const handleNextAyah = () => {
    next();
    triggerScrollToAyah();
  };

  const handlePreviousAyah = () => {
    previous();
    triggerScrollToAyah();
  };

  const handleClose = () => {
    setIsPlayerVisible(false);
    setContextIsPlaying(false);
    if (audioPlayer.current) {
      audioPlayer.current.pause();
      audioPlayer.current.src = "";
    }
    if (nextAudioPlayer.current) {
      nextAudioPlayer.current.pause();
      nextAudioPlayer.current.src = "";
    }
  };

  return (
    <>
      {showMobileSheet && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[199] md:hidden animate-in fade-in duration-200"
          onClick={() => {
            setShowMobileSheet(false);
            setShowReciterSheet(false);
          }}
        />
      )}

      <div className="fixed bottom-0 left-0 right-0 z-[200] bg-background/90 backdrop-blur-2xl border-t border-border/50 shadow-player">
        {isRepeatModeActive && repeatConfig && repeatStatus && (
          <div className="px-4 max-w-7xl mx-auto w-full">
            <div
              className="flex items-center justify-between rounded-full border px-3 py-1.5 shadow-sm transition-all duration-200 hover:shadow-md"
              style={{
                background: "hsl(var(--primary) / 0.08)",
                borderColor: "hsl(var(--primary) / 0.15)",
              }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: "hsl(var(--primary) / 0.12)" }}
                >
                  <AppIcon
                    icon={IconRepeat}
                    className="text-[10px] animate-spin"
                    style={{
                      color: "hsl(var(--primary))",
                      animationDuration: "3s",
                    }}
                  />
                </div>
                <span
                  className="text-[11px] font-medium truncate"
                  style={{ color: "hsl(var(--primary))" }}
                >
                  {repeatConfig.startAyah === repeatConfig.endAyah
                    ? t("listenQuran.player.repeatAyah", {
                        number: displayNumber(repeatConfig.startAyah),
                      })
                    : t("listenQuran.player.repeatAyahs", {
                        start: displayNumber(repeatConfig.startAyah),
                        end: displayNumber(repeatConfig.endAyah),
                      })}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span
                  className="text-[11px] font-bold"
                  style={{ color: "hsl(var(--primary))" }}
                >
                  {t("listenQuran.player.ayahWithNumber", {
                    number: displayNumber(currentAyah),
                  })}
                </span>
                <span
                  className="text-[10px] font-medium"
                  style={{ color: "hsl(var(--primary) / 0.9)" }}
                >
                  {language === "ar"
                    ? `(${toArabicNumber(parseInt(repeatStatus.repsDisplay))}/${toArabicNumber(repeatStatus.currentRep)})`
                    : `(${repeatStatus.currentRep}/${repeatStatus.repsDisplay})`}
                </span>
              </div>

              <button
                onClick={handleCancelRepeat}
                aria-label={t("listenQuran.player.cancelRepeat")}
                className="w-5 h-5 rounded-full flex items-center justify-center transition-all duration-150 shrink-0 hover:scale-110"
                style={{
                  background: "hsl(var(--primary) / 0.1)",
                  color: "hsl(var(--primary) / 0.6)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "hsl(var(--destructive) / 0.12)";
                  e.currentTarget.style.color = "hsl(var(--destructive))";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "hsl(var(--primary) / 0.1)";
                  e.currentTarget.style.color = "hsl(var(--primary) / 0.6)";
                }}
              >
                <AppIcon icon={IconX} className="text-[10px]" />
              </button>
            </div>
          </div>
        )}

        <AudioPlayerProgressBar
          progressRef={progressRef}
          currentTime={currentTime}
          duration={duration}
          formatTime={formatTime}
          progressPercentage={progressPercentage}
          onChange={(value) => handleSliderChange(value)}
          onPointerDown={handleSliderMouseDown}
          onPointerUp={handleSliderMouseUp}
          onTouchStart={handleSliderMouseDown}
          onTouchEnd={handleSliderMouseUp}
          onJumpToAyah={triggerScrollToAyah}
        />

        <div className="py-2.5 px-4 max-w-7xl mx-auto w-full">
          <div className="flex md:hidden items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
              <div className="min-w-0 flex flex-col justify-center flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-bold text-foreground truncate leading-tight">
                    {t("listenQuran.player.surahWithName", { name: surahName })}
                  </h3>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                  <span className="truncate font-medium">{reciterName}</span>
                </div>
              </div>
            </div>

            <div dir="ltr" className="flex items-center gap-0.5 shrink-0">
              {!isListenPage && (
                <>
                  <PlayerIconButton
                    onClick={handleClose}
                    tooltip={t("listenQuran.player.close")}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                  >
                    <AppIcon icon={IconX} className="text-xs" />
                  </PlayerIconButton>
                  <div className="w-px h-5 bg-border mx-1" />
                </>
              )}

              {isRepeatModeActive || skipMode === "verse" ? (
                <>
                  <PlayerIconButton
                    onClick={handlePreviousAyah}
                    disabled={prevAyahDisabled}
                    tooltip={t("listenQuran.player.previousVerse")}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${prevAyahDisabled ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary"}`}
                  >
                    <AppIcon icon={IconPlayerSkipBack} className="text-xs" />
                  </PlayerIconButton>

                  <PlayerIconButton
                    tooltip={t("listenQuran.player.playPause")}
                    onClick={handleTogglePlayPause}
                    disabled={isBuffering}
                    className={`w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/25 transition-all active:scale-95 ${isBuffering ? "opacity-80" : "hover:scale-105"}`}
                  >
                    {isBuffering ? (
                      <AppIcon icon={IconLoader2} className="animate-spin text-sm" />
                    ) : (
                      <AppIcon
                        icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
                        className={`text-sm ${!isPlaying ? "ml-0.5" : ""}`}
                      />
                    )}
                  </PlayerIconButton>

                  <PlayerIconButton
                    tooltip={t("listenQuran.player.nextVerse")}
                    onClick={handleNextAyah}
                    disabled={nextAyahDisabled}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${nextAyahDisabled ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary"}`}
                  >
                    <AppIcon icon={IconPlayerSkipForward} className="text-xs" />
                  </PlayerIconButton>
                </>
              ) : (
                <>
                  <PlayerIconButton
                    onClick={skipBackward15}
                    tooltip={t("listenQuran.player.back15", { seconds: 15 })}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:text-primary hover:bg-secondary transition-all"
                  >
                    <SkipIcon direction="backward" className="w-5 h-5" />
                  </PlayerIconButton>

                  <PlayerIconButton
                    tooltip={t("listenQuran.player.playPause")}
                    onClick={handleTogglePlayPause}
                    disabled={isBuffering}
                    className={`w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/25 transition-all active:scale-95 ${isBuffering ? "opacity-80" : "hover:scale-105"}`}
                  >
                    {isBuffering ? (
                      <AppIcon icon={IconLoader2} className="animate-spin text-sm" />
                    ) : (
                      <AppIcon
                        icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
                        className={`text-sm ${!isPlaying ? "ml-0.5" : ""}`}
                      />
                    )}
                  </PlayerIconButton>

                  <PlayerIconButton
                    onClick={skipForward15}
                    tooltip={t("listenQuran.player.forward15", { seconds: 15 })}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-foreground hover:text-primary hover:bg-secondary transition-all"
                  >
                    <SkipIcon direction="forward" className="w-5 h-5" />
                  </PlayerIconButton>
                </>
              )}

              <div className="w-px h-5 bg-border mx-1" />

              <PlayerIconButton
                tooltip={t("listenQuran.player.options")}
                onClick={() => setShowMobileSheet(true)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                <AppIcon icon={IconDotsVertical} className="text-xs" />
              </PlayerIconButton>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="min-w-0 flex flex-col justify-center">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-base font-bold text-foreground truncate leading-tight">
                    {t("listenQuran.player.surahWithName", { name: surahName })}
                  </h3>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                  <span className="truncate font-medium">{reciterName}</span>
                  <span className="text-border">|</span>
                  <span className="tabular-nums bg-muted px-2 py-0.5 rounded-full">
                    {currentAyahIndex + 1}/{totalAyahs}
                  </span>
                </div>
              </div>
            </div>

            <div
              dir="ltr"
              className="flex items-center gap-2 shrink-0 mx-auto absolute left-1/2 -translate-x-1/2"
            >
              <PlayerIconButton
                onClick={handlePreviousAyah}
                disabled={prevAyahDisabled}
                tooltip={t("listenQuran.player.previousVerse")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${prevAyahDisabled ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary hover:scale-110 active:scale-95"}`}
              >
                <AppIcon icon={IconPlayerSkipBack} className="text-sm" />
              </PlayerIconButton>

              <PlayerIconButton
                onClick={skipBackward15}
                disabled={isRepeatModeActive}
                tooltip={t("listenQuran.player.back15", { seconds: 15 })}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 ${isRepeatModeActive ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary"}`}
              >
                <SkipIcon direction="backward" className="w-6 h-6" />
              </PlayerIconButton>

              <PlayerIconButton
                onClick={handleTogglePlayPause}
                disabled={isBuffering}
                tooltip={
                  isPlaying ? t("listenQuran.player.pause") : t("listenQuran.player.play")
                }
                className={`w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg shadow-primary/30 transition-all duration-200 active:scale-95 ${isBuffering ? "opacity-80 cursor-wait" : "hover:scale-105 hover:shadow-primary/40"}`}
              >
                {isBuffering ? (
                  <AppIcon icon={IconLoader2} className="animate-spin text-base" />
                ) : (
                  <AppIcon
                    icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
                    className={`text-base ${!isPlaying ? "ml-0.5" : ""}`}
                  />
                )}
              </PlayerIconButton>

              <PlayerIconButton
                onClick={skipForward15}
                disabled={isRepeatModeActive}
                tooltip={t("listenQuran.player.forward15", { seconds: 15 })}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 ${isRepeatModeActive ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary"}`}
              >
                <SkipIcon direction="forward" className="w-6 h-6" />
              </PlayerIconButton>

              <PlayerIconButton
                onClick={handleNextAyah}
                disabled={nextAyahDisabled}
                tooltip={t("listenQuran.player.nextVerse")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${nextAyahDisabled ? "text-muted-foreground/30 cursor-not-allowed" : "text-foreground hover:text-primary hover:bg-secondary hover:scale-110 active:scale-95"}`}
              >
                <AppIcon icon={IconPlayerSkipForward} className="text-sm" />
              </PlayerIconButton>
            </div>

            <div className="flex items-center gap-1 flex-1 justify-end">
              <PlayerIconButton
                onClick={() => {
                  setIsMuted(!isMuted);
                  if (audioPlayer.current) audioPlayer.current.muted = !isMuted;
                }}
                tooltip={
                  isMuted ? t("listenQuran.player.unmute") : t("listenQuran.player.mute")
                }
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${isMuted ? "text-destructive bg-destructive/10" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
              >
                <AppIcon
                  icon={isMuted ? IconVolumeOff : IconVolume}
                  className="text-sm"
                />
              </PlayerIconButton>

              <div className="relative">
                <PlayerIconButton
                  buttonRef={speedBtnRef}
                  onClick={() => {
                    const next = !showSpeedDropdown;
                    setShowSpeedDropdown(next);
                    if (next) setSpeedDropdownSide(computeDropdownSide(speedBtnRef, 160));
                  }}
                  tooltip={t("listenQuran.player.playbackSpeed")}
                  className={`h-9 px-2.5 mt-1 min-w-[2.5rem] rounded-full flex items-center justify-center text-base font-bold tabular-nums transition-all duration-200 ${showSpeedDropdown ? "text-primary bg-secondary ring-2 ring-primary/20" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
                >
                  {playbackRate}×
                </PlayerIconButton>

                {showSpeedDropdown && (
                  <div
                    ref={speedDropdownRef}
                    className={`absolute bottom-[calc(100%+12px)] ${speedDropdownSide === "right" ? "right-0" : "left-0"} w-40 max-w-[calc(100vw-1rem)] bg-popover/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-border overflow-hidden z-[500] animate-in slide-in-from-bottom-2 fade-in duration-200`}
                  >
                    <div className="px-4 py-3 bg-muted/50 border-b border-border">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {t("listenQuran.player.playbackSpeed")}
                      </span>
                    </div>
                    <div className="py-1">
                      {PLAYBACK_SPEED_OPTIONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => handleChangeSpeed(s)}
                          className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-center gap-3 ${playbackRate === s ? "bg-primary/10 text-primary font-semibold" : "text-foreground hover:bg-muted"}`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${playbackRate === s ? "border-primary" : "border-muted-foreground/30"}`}
                          >
                            {playbackRate === s && (
                              <div className="w-2 h-2 rounded-full bg-primary" />
                            )}
                          </div>
                          {s}x
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <PlayerIconButton
                onClick={handleDownload}
                disabled={
                  downloadStatus === "downloading" || downloadStatus === "success"
                }
                tooltip={t("listenQuran.player.downloadSurah")}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${downloadStatus === "success" ? "text-success bg-success/10" : downloadStatus === "error" ? "text-destructive bg-destructive/10" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
              >
                <AppIcon
                  icon={
                    downloadStatus === "success"
                      ? IconCheck
                      : downloadStatus === "error"
                        ? IconAlertTriangle
                        : IconDownload
                  }
                  className={`text-sm ${downloadStatus === "downloading" ? "animate-bounce" : ""}`}
                />
              </PlayerIconButton>

              <div className="w-px h-5 bg-border mx-1" />

              {isReadQuranPage && (
                <PlayerIconButton
                  onClick={triggerScrollToAyah}
                  tooltip={t("listenQuran.player.jumpToAyah")}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary transition-all duration-200 hover:scale-110"
                >
                  <AppIcon icon={IconArrowUp} className="text-sm" />
                </PlayerIconButton>
              )}

              <AudioPlayerReciterDropdown
                language={language}
                reciterId={reciterId}
                isListenPage={isListenPage}
                showReciterDropdown={showReciterDropdown}
                setShowReciterDropdown={setShowReciterDropdown}
                onReciterChange={setReciterId}
                dropdownRef={dropdownRef}
                micBtnRef={micBtnRef}
              />

              <div className="relative">
                <PlayerIconButton
                  buttonRef={repeatBtnRef}
                  onClick={() => openRepeatPanel()}
                  tooltip={t("listenQuran.player.repeatMode")}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${isRepeatModeActive ? "text-primary bg-primary/10 ring-2 ring-primary/20" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
                >
                  <AppIcon icon={IconRepeat} className="text-sm" />
                </PlayerIconButton>

                {showRepeatDropdown && (
                  <div
                    ref={repeatDropdownRef}
                    className={`absolute bottom-[calc(100%+12px)] ${repeatDropdownSide === "right" ? "right-0" : "left-0"} w-80 max-w-[calc(100vw-1rem)] bg-popover/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-border overflow-hidden z-[500] animate-in slide-in-from-bottom-2 fade-in duration-200`}
                  >
                    <RepeatModePanel
                      language={language}
                      totalAyahs={totalAyahs}
                      currentAyahIndex={currentAyahIndex}
                      initialStartAyah={repeatInitial.startAyah ?? currentAyahIndex + 1}
                      initialMode={repeatInitial.mode}
                      openEndPicker={repeatInitial.openEndPicker}
                      onStart={handleStartRepeat}
                      onClose={() => setShowRepeatDropdown(false)}
                      playbackRate={playbackRate}
                      onChangePlaybackRate={setPlaybackRate}
                    />
                  </div>
                )}
              </div>

              {!isListenPage && (
                <>
                  <div className="w-px h-5 bg-border mx-1" />
                  <PlayerIconButton
                    onClick={handleClose}
                    tooltip={t("listenQuran.player.close")}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200 hover:rotate-90 ml-1"
                  >
                    <AppIcon icon={IconX} className="text-base" />
                  </PlayerIconButton>
                </>
              )}
            </div>
          </div>
        </div>

        <audio ref={audioPlayer} className="hidden" muted={isMuted} />
        <audio ref={nextAudioPlayer} className="hidden" muted={isMuted} />
      </div>

      <AudioPlayerMobileSheet
        language={language}
        isListenPage={isListenPage}
        isReadQuranPage={isReadQuranPage}
        reciterId={reciterId}
        showMobileSheet={showMobileSheet}
        setShowMobileSheet={setShowMobileSheet}
        showReciterSheet={showReciterSheet}
        setShowReciterSheet={setShowReciterSheet}
        showRepeatSheet={showRepeatSheet}
        setShowRepeatSheet={setShowRepeatSheet}
        showSpeedSheet={showSpeedSheet}
        setShowSpeedSheet={setShowSpeedSheet}
        playbackRate={playbackRate}
        setPlaybackRate={setPlaybackRate}
        setReciterId={setReciterId}
        mobileSheetRef={mobileSheetRef}
        surahName={surahName}
        reciterName={reciterName}
        currentAyahIndex={currentAyahIndex}
        totalAyahs={totalAyahs}
        downloadStatus={downloadStatus}
        onJumpToAyah={triggerScrollToAyah}
        onDownload={handleDownload}
        skipMode={skipMode}
        setSkipMode={setSkipMode}
        onStartRepeat={handleStartRepeat}
        repeatInitial={repeatInitial}
      />
    </>
  );
};

function ListenModePlayer() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    track,
    isPlaying,
    currentTime,
    duration,
    isMuted,
    toggle,
    seek,
    skip,
    toggleMute,
  } = useListenAudio();
  const [shared, setShared] = useState(false);

  if (!track) return null;

  const isArabic = language === "ar";
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const surahName = isArabic ? track.surahNameAr : track.surahNameEn;
  const reciterName = isArabic ? track.reciterNameAr : track.reciterNameEn;

  const handleDownload = () => {
    const iframe = document.createElement("iframe");
    iframe.name = "listen-download";
    iframe.style.cssText = "display:none;width:0;height:0;border:0;position:absolute;";
    document.body.appendChild(iframe);

    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/api/download-audio";
    form.target = iframe.name;

    const urls = document.createElement("input");
    urls.type = "hidden";
    urls.name = "urls";
    urls.value = JSON.stringify([track.url]);
    form.appendChild(urls);

    const name = document.createElement("input");
    name.type = "hidden";
    name.name = "fileName";
    name.value = `${track.reciterNameEn}-${String(track.surah).padStart(3, "0")}`;
    form.appendChild(name);

    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);
    setTimeout(() => iframe.remove(), 10_000);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${surahName} — ${reciterName}`,
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      // User cancelled.
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto w-[92%] max-w-7xl py-3">
        <div className="flex items-center gap-3" dir="ltr">
          <span
            className="w-10 text-center text-xs tabular-nums text-muted-foreground"
            dir="ltr"
          >
            {formatClock(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            onChange={(event) => seek(Number(event.target.value))}
            dir="ltr"
            aria-label={t("listenQuran.catalog.playSurah")}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
            style={{
              background: `linear-gradient(to right, var(--color-primary) ${progress}%, var(--color-muted) ${progress}%)`,
            }}
          />
          <span
            className="w-10 text-center text-xs tabular-nums text-muted-foreground"
            dir="ltr"
          >
            {formatClock(duration)}
          </span>
        </div>

        <div
          className={`mt-2 flex items-center justify-between gap-3 ${
            isArabic ? "flex-row-reverse" : ""
          }`}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={
                isMuted ? t("listenQuran.player.unmute") : t("listenQuran.player.mute")
              }
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <AppIcon
                icon={isMuted ? IconVolumeOff : IconVolume}
                className="text-base"
              />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              aria-label={t("listenQuran.catalog.download")}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <AppIcon icon={IconDownload} className="text-base" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label={t("listenQuran.catalog.share")}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <AppIcon icon={IconShare2} className="text-base" />
            </button>
          </div>

          <div className="flex items-center gap-2" dir="ltr">
            <button
              type="button"
              onClick={() => skip(-15)}
              aria-label={t("listenQuran.player.back15", { seconds: 15 })}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <AppIcon
                icon={IconRotateClockwise2}
                className="text-base ltr:-scale-x-100"
              />
            </button>

            <button
              type="button"
              onClick={toggle}
              aria-label={
                isPlaying
                  ? t("listenQuran.player.pause")
                  : t("listenQuran.player.play")
              }
              className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
            >
              <AppIcon
                icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
                className="text-xl"
              />
            </button>

            <button
              type="button"
              onClick={() => skip(15)}
              aria-label={t("listenQuran.player.forward15", { seconds: 15 })}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <AppIcon icon={IconRotateClockwise2} className="text-base" />
            </button>
          </div>

          <div className="min-w-0 text-end">
            <p className="truncate text-sm font-bold text-foreground">
              {t("readQuran.surahWithName", { name: surahName })}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {t("listenQuran.player.reciterTitle", { name: reciterName })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatClock(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const total = Math.floor(value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export const AudioPlayer = () => {
  const { track } = useListenAudio();
  return track ? <ListenModePlayer /> : <ReadAudioPlayer />;
};
