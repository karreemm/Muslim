"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export interface ListenTrack {
  editionId: string;
  surah: number;
  url: string;
  reciterNameAr: string;
  reciterNameEn: string;
  rewayaAr: string;
  rewayaEn: string;
  styleAr: string;
  styleEn: string;
  surahNameAr: string;
  surahNameEn: string;
}

interface ListenAudioContextValue {
  track: ListenTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isMuted: boolean;
  playTrack: (track: ListenTrack, autoplay?: boolean) => void;
  stop: () => void;
  toggle: () => void;
  seek: (time: number) => void;
  skip: (seconds: number) => void;
  toggleMute: () => void;
}

const ListenAudioContext = createContext<ListenAudioContextValue | null>(null);

export function ListenAudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = useState<ListenTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);

    const stopAudio = () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setTrack(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    };

    window.addEventListener("listen:stop", stopAudio);
    window.addEventListener("quran:started", stopAudio);

    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      window.removeEventListener("listen:stop", stopAudio);
      window.removeEventListener("quran:started", stopAudio);
    };
  }, []);

  const playTrack = useCallback((next: ListenTrack, autoplay = true) => {
    const audio = audioRef.current;
    if (!audio) return;

    window.dispatchEvent(new CustomEvent("quran:stop"));

    if (audio.src !== next.url) {
      audio.src = next.url;
      audio.load();
    }

    setTrack(next);
    setCurrentTime(0);
    setDuration(0);

    if (autoplay) {
      void audio.play().catch(() => setIsPlaying(false));
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    setTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      void audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [track]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(audio.duration || 0, time));
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const skip = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(
      0,
      Math.min(audio.duration || Number.MAX_SAFE_INTEGER, audio.currentTime + seconds),
    );
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  }, []);

  return (
    <ListenAudioContext.Provider
      value={{
        track,
        isPlaying,
        currentTime,
        duration,
        isMuted,
        playTrack,
        stop,
        toggle,
        seek,
        skip,
        toggleMute,
      }}
    >
      {children}
      <audio ref={audioRef} className="hidden" preload="metadata" />
    </ListenAudioContext.Provider>
  );
}

export function useListenAudio() {
  const context = useContext(ListenAudioContext);
  if (!context) {
    throw new Error("useListenAudio must be used within a ListenAudioProvider");
  }
  return context;
}
