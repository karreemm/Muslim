"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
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
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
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

const READ_SESSION_KEY = "muslim-read-player-session-v1";
const READ_SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24;

interface ReadSessionSnapshot {
  surahNumber: number;
  reciterId: string;
  activeAyahIndex: number;
  surahQueue: number[];
  wasPlaying: boolean;
  savedAt: number;
}

function readReadSession(): ReadSessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(READ_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const saved = parsed as Partial<ReadSessionSnapshot>;
    if (
      typeof saved.surahNumber !== "number" ||
      typeof saved.reciterId !== "string" ||
      typeof saved.activeAyahIndex !== "number" ||
      typeof saved.savedAt !== "number" ||
      Date.now() - saved.savedAt > READ_SESSION_MAX_AGE_MS ||
      !saved.wasPlaying
    ) {
      return null;
    }
    return {
      surahNumber: saved.surahNumber,
      reciterId: saved.reciterId,
      activeAyahIndex: Math.max(0, Math.floor(saved.activeAyahIndex)),
      surahQueue: Array.isArray(saved.surahQueue)
        ? saved.surahQueue.filter(
            (item): item is number => typeof item === "number",
          )
        : [],
      wasPlaying: Boolean(saved.wasPlaying),
      savedAt: saved.savedAt,
    };
  } catch {
    return null;
  }
}

function writeReadSession(snapshot: ReadSessionSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(READ_SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore unavailable session storage.
  }
}

function clearReadSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(READ_SESSION_KEY);
  } catch {
    // Ignore unavailable session storage.
  }
}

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
  const { isOnline } = useOffline();
  const { resolveReadReciter, hasReadSurahAudio } = useOfflineAudio();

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

  const readSessionRef = useRef<ReadSessionSnapshot | null>(null);
  const lastReadSessionSaveRef = useRef(0);
  const wasPlayerVisibleRef = useRef(false);

  useEffect(() => {
    if (!isPlayerVisible || surahNumber === null) {
      if (wasPlayerVisibleRef.current) {
        readSessionRef.current = null;
        clearReadSession();
      }
      wasPlayerVisibleRef.current = false;
      return;
    }
    wasPlayerVisibleRef.current = true;
    readSessionRef.current = {
      surahNumber,
      reciterId,
      activeAyahIndex,
      surahQueue,
      wasPlaying: isPlaying,
      savedAt: Date.now(),
    };
    const now = Date.now();
    if (now - lastReadSessionSaveRef.current > 800) {
      lastReadSessionSaveRef.current = now;
      writeReadSession(readSessionRef.current);
    }
  }, [
    activeAyahIndex,
    isPlayerVisible,
    isPlaying,
    reciterId,
    surahNumber,
    surahQueue,
  ]);

  useEffect(() => {
    const handleLeave = () => {
      if (readSessionRef.current) {
        writeReadSession({
          ...readSessionRef.current,
          savedAt: Date.now(),
        });
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") handleLeave();
    };
    window.addEventListener("pagehide", handleLeave);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", handleLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Restore the active read player after offline/full-document route changes.
  useEffect(() => {
    const saved = readReadSession();
    if (!saved) {
      clearReadSession();
      return;
    }
    setSurahNumber(saved.surahNumber);
    setReciterId(saved.reciterId);
    setSurahQueue(saved.surahQueue);
    setActiveAyahIndex(saved.activeAyahIndex);
    setRequestedAyahIndex(saved.activeAyahIndex);
    setStopAfterAyahIndex(null);
    setIsRepeatModeActive(false);
    setRepeatConfig(null);
    setHifzRequest(null);
    setIsPlayerVisible(true);
    setIsListeningFocusLocked(true);
    setIsPlaying(true);
    setPlayAyahTrigger((t) => t + 1);
    triggerScrollToAyah(saved.activeAyahIndex);
  }, [triggerScrollToAyah]);

  const playSurah = useCallback(
    (sNumber: number, rId?: string, queue: number[] = []) => {
      let reciterToUse = rId ?? reciterId;
      if (!isOnline) {
        const resolved = resolveReadReciter(sNumber, reciterToUse);
        if (!resolved) return;
        if (
          queue.length > 0 &&
          !queue.every((surah) => hasReadSurahAudio(surah, resolved))
        ) {
          return;
        }
        reciterToUse = resolved;
      }
      setSurahNumber(sNumber);
      setSurahQueue(queue);
      if (rId) {
        setReciterId(reciterToUse);
        writeString(STORAGE_KEYS.preferredReciter, reciterToUse);
      } else if (!isOnline && reciterToUse !== reciterId) {
        setReciterId(reciterToUse);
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
    [
      claim,
      hasReadSurahAudio,
      isOnline,
      reciterId,
      resolveReadReciter,
      triggerScrollToAyah,
    ],
  );

  const playSurahAyah = useCallback(
    (
      sNumber: number,
      ayahIndex: number,
      rId?: string,
      queue: number[] = [],
      stopAfterAyah = false,
    ) => {
      let reciterToUse = rId ?? reciterId;
      if (!isOnline) {
        const resolved = resolveReadReciter(sNumber, reciterToUse);
        if (!resolved) return;
        reciterToUse = resolved;
      }
      setSurahNumber(sNumber);
      setSurahQueue(queue);
      if (rId) {
        setReciterId(reciterToUse);
        writeString(STORAGE_KEYS.preferredReciter, reciterToUse);
      } else if (!isOnline && reciterToUse !== reciterId) {
        setReciterId(reciterToUse);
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
    [
      claim,
      isOnline,
      reciterId,
      resolveReadReciter,
      triggerScrollToAyah,
    ],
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
