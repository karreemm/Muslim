"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import {
  RepeatConfig,
  HifzRequest,
  PlaybackSpeed,
} from "@/components/general/audio-player/types";
import {
  STORAGE_KEYS,
  readNumber,
  readString,
  writeNumber,
  writeString,
} from "@/lib/storage";
import { useAudioSession } from "@/context/audio/AudioSessionContext";
import { trackEvent } from "@/lib/analytics/client";

interface QuranAudioContextType {
  surahNumber: number | null;
  reciterId: string;
  isPlaying: boolean;
  activeAyahIndex: number;
  isPlayerVisible: boolean;
  isListeningFocusLocked: boolean;
  toggleListeningFocusLocked: () => void;
  surahQueue: number[];
  currentAyahTime: number;
  currentAyahDuration: number;
  showProgressBar: boolean;
  showDetails: boolean;
  playSurah: (surahNumber: number, reciterId?: string, queue?: number[]) => void;
  playSurahAyah: (
    surahNumber: number,
    ayahIndex: number,
    reciterId?: string,
    queue?: number[],
    stopAfterAyah?: boolean,
  ) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setActiveAyahIndex: (index: number) => void;
  setIsPlayerVisible: (visible: boolean) => void;
  setReciterId: (reciterId: string) => void;
  setCurrentAyahTime: (time: number) => void;
  setCurrentAyahDuration: (duration: number) => void;
  setShowProgressBar: (show: boolean) => void;
  setShowDetails: (show: boolean) => void;
  setSurahNumber: (num: number) => void;
  playTrigger: number;
  playAyahTrigger: number;
  requestedAyahIndex: number | null;
  stopAfterAyahIndex: number | null;
  scrollToAyahTrigger: number;
  scrollToAyahIndex: number | null;
  scrollToAyahSmooth: boolean;
  scrollToAyahAlignToTop: boolean;
  triggerScrollToAyah: (
    ayahIndex?: number,
    smooth?: boolean,
    alignToTop?: boolean,
  ) => void;
  clearStopAfterAyah: () => void;
  repeatConfig: RepeatConfig | null;
  isRepeatModeActive: boolean;
  startRepeatMode: (config: RepeatConfig) => void;
  stopRepeatMode: () => void;
  hifzRequest: HifzRequest | null;
  requestHifzFromAyah: (surahNumber: number, ayahNumber: number) => void;
  clearHifzRequest: () => void;
  playbackRate: PlaybackSpeed;
  setPlaybackRate: (rate: number) => void;
}

const QuranAudioContext = createContext<QuranAudioContextType | null>(null);

export const QuranAudioProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [surahNumber, setSurahNumber] = useState<number | null>(null);
  const [reciterId, setReciterId] = useState<string>("ar.alafasy");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeAyahIndex, setActiveAyahIndex] = useState<number>(0);
  const [isPlayerVisible, setIsPlayerVisible] = useState<boolean>(false);
  const [isListeningFocusLocked, setIsListeningFocusLocked] =
    useState<boolean>(true);
  const [surahQueue, setSurahQueue] = useState<number[]>([]);
  const [currentAyahTime, setCurrentAyahTime] = useState<number>(0);
  const [currentAyahDuration, setCurrentAyahDuration] = useState<number>(0);
  const [showProgressBar, setShowProgressBar] = useState<boolean>(true);
  const [showDetails, setShowDetails] = useState<boolean>(true);
  const [playTrigger, setPlayTrigger] = useState<number>(0);
  const [playAyahTrigger, setPlayAyahTrigger] = useState<number>(0);
  const [requestedAyahIndex, setRequestedAyahIndex] = useState<number | null>(null);
  const [stopAfterAyahIndex, setStopAfterAyahIndex] = useState<number | null>(null);
  const [scrollToAyahTrigger, setScrollToAyahTrigger] = useState<number>(0);
  const [scrollToAyahIndex, setScrollToAyahIndex] = useState<number | null>(null);
  const [scrollToAyahSmooth, setScrollToAyahSmooth] = useState<boolean>(false);
  const [scrollToAyahAlignToTop, setScrollToAyahAlignToTop] =
    useState<boolean>(false);

  const [repeatConfig, setRepeatConfig] = useState<RepeatConfig | null>(null);
  const [isRepeatModeActive, setIsRepeatModeActive] = useState<boolean>(false);
  const [hifzRequest, setHifzRequest] = useState<HifzRequest | null>(null);

  const [playbackRate, setPlaybackRateState] = useState<PlaybackSpeed>(1);
  const setPlaybackRate = (rate: number) => setPlaybackRateState(rate as PlaybackSpeed);
  const { claim } = useAudioSession();

  useEffect(() => {
    const saved = readNumber(STORAGE_KEYS.audioPlaybackRate, 1);
    if (saved === 1 || saved === 0.75 || saved === 0.5) {
      setPlaybackRate(saved as PlaybackSpeed);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    writeNumber(STORAGE_KEYS.audioPlaybackRate, playbackRate);
  }, [playbackRate]);

  useEffect(() => {
    if (!isPlayerVisible) setIsListeningFocusLocked(true);
  }, [isPlayerVisible]);

  const triggerScrollToAyah = useCallback(
    (ayahIndex?: number, smooth = false, alignToTop = false) => {
      setScrollToAyahIndex(ayahIndex ?? null);
      setScrollToAyahSmooth(smooth);
      setScrollToAyahAlignToTop(alignToTop);
      setScrollToAyahTrigger((t) => t + 1);
    },
    [],
  );

  const clearStopAfterAyah = useCallback(() => {
    setStopAfterAyahIndex(null);
  }, []);

  const toggleListeningFocusLocked = useCallback(() => {
    setIsListeningFocusLocked((current) => !current);
  }, []);

  const startRepeatMode = useCallback((config: RepeatConfig) => {
    setRepeatConfig(config);
    setIsRepeatModeActive(true);
  }, []);

  const stopRepeatMode = useCallback(() => {
    setIsRepeatModeActive(false);
    setRepeatConfig(null);
  }, []);

  const clearHifzRequest = useCallback(() => {
    setHifzRequest(null);
  }, []);

  const requestHifzFromAyah = useCallback(
    (sNumber: number, ayahNumber: number) => {
      if (surahNumber !== sNumber || !isPlayerVisible) {
        setSurahNumber(sNumber);
        setSurahQueue([]);
        setActiveAyahIndex(ayahNumber - 1);
        setRequestedAyahIndex(ayahNumber - 1);
        setStopAfterAyahIndex(null);
        setIsPlayerVisible(true);
        setIsListeningFocusLocked(true);
        setIsPlaying(true);
        setPlayAyahTrigger((t) => t + 1);
      }
      setHifzRequest({
        startAyah: ayahNumber,
        mode: "custom",
        openEndPicker: true,
      });
    },
    [
      surahNumber,
      isPlayerVisible,
      setSurahNumber,
      setSurahQueue,
      setActiveAyahIndex,
      setRequestedAyahIndex,
      setStopAfterAyahIndex,
      setIsPlayerVisible,
      setIsPlaying,
      setPlayAyahTrigger,
    ],
  );

  useEffect(() => {
    const savedReciter = readString(STORAGE_KEYS.preferredReciter);
    if (savedReciter) {
      setReciterId(savedReciter);
    }
  }, []);

  const playSurah = useCallback(
    (sNumber: number, rId?: string, queue: number[] = []) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return;
      }
      setSurahNumber(sNumber);
      setSurahQueue(queue);
      if (rId) {
        setReciterId(rId);
        writeString(STORAGE_KEYS.preferredReciter, rId);
      }
      setActiveAyahIndex(0);
      setRequestedAyahIndex(null);
      setStopAfterAyahIndex(null);
      setIsRepeatModeActive(false);
      setRepeatConfig(null);
      setHifzRequest(null);
      setIsPlayerVisible(true);
      setIsListeningFocusLocked(true);
      setIsPlaying(true);
      setPlayTrigger((t) => t + 1);
      triggerScrollToAyah(0);
      trackEvent("quran_audio_play", { mode: "surah", surah: sNumber });
      claim("read");
    },
    [claim, triggerScrollToAyah],
  );

  const playSurahAyah = useCallback(
    (
      sNumber: number,
      ayahIndex: number,
      rId?: string,
      queue: number[] = [],
      stopAfterAyah = false,
    ) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return;
      }
      setSurahNumber(sNumber);
      setSurahQueue(queue);
      if (rId) {
        setReciterId(rId);
        writeString(STORAGE_KEYS.preferredReciter, rId);
      }
      setActiveAyahIndex(ayahIndex);
      setRequestedAyahIndex(ayahIndex);
      setStopAfterAyahIndex(stopAfterAyah ? ayahIndex : null);
      setIsRepeatModeActive(false);
      setRepeatConfig(null);
      setHifzRequest(null);
      setIsPlayerVisible(true);
      setIsListeningFocusLocked(true);
      setIsPlaying(true);
      setPlayAyahTrigger((t) => t + 1);
      triggerScrollToAyah(ayahIndex);
      trackEvent("quran_audio_play", { mode: "ayah", surah: sNumber });
      claim("read");
    },
    [claim, triggerScrollToAyah],
  );

  return (
    <QuranAudioContext.Provider
      value={{
        surahNumber,
        reciterId,
        isPlaying,
        activeAyahIndex,
        isPlayerVisible,
        isListeningFocusLocked,
        toggleListeningFocusLocked,
        surahQueue,
        currentAyahTime,
        currentAyahDuration,
        showProgressBar,
        showDetails,
        playTrigger,
        playAyahTrigger,
        requestedAyahIndex,
        stopAfterAyahIndex,
        scrollToAyahTrigger,
        scrollToAyahIndex,
        scrollToAyahSmooth,
        scrollToAyahAlignToTop,
        triggerScrollToAyah,
        clearStopAfterAyah,
        repeatConfig,
        isRepeatModeActive,
        startRepeatMode,
        stopRepeatMode,
        hifzRequest,
        requestHifzFromAyah,
        clearHifzRequest,
        playbackRate,
        setPlaybackRate,
        playSurah,
        playSurahAyah,
        setIsPlaying,
        setActiveAyahIndex,
        setIsPlayerVisible,
        setReciterId,
        setCurrentAyahTime,
        setCurrentAyahDuration,
        setShowProgressBar,
        setShowDetails,
        setSurahNumber,
      }}
    >
      {children}
    </QuranAudioContext.Provider>
  );
};

export const useQuranAudio = () => {
  const context = useContext(QuranAudioContext);
  if (!context) {
    throw new Error("useQuranAudio must be used within a QuranAudioProvider");
  }
  return context;
};
