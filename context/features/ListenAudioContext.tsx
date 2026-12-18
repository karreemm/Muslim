"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAudioSession } from "@/context/audio/AudioSessionContext";
import { trackEvent } from "@/lib/analytics/client";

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
  durationSeconds?: number;
}

interface ListenAudioContextValue {
  track: ListenTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isMuted: boolean;
  playbackRate: number;
  playTrack: (track: ListenTrack, autoplay?: boolean) => void;
  stop: () => void;
  toggle: () => void;
  seek: (time: number) => void;
  skip: (seconds: number) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
}

const ListenAudioContext = createContext<ListenAudioContextValue | null>(null);

function resolveDuration(
  track: ListenTrack | null,
  reportedDuration: number,
): number {
  if (track && Number.isFinite(track.durationSeconds)) {
    return track.durationSeconds as number;
  }

  return Number.isFinite(reportedDuration) ? reportedDuration : 0;
}

export function ListenAudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<ListenTrack | null>(null);
  const durationRef = useRef(0);
  const [track, setTrack] = useState<ListenTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const { claim, registerStop } = useAudioSession();

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    trackRef.current = null;
    durationRef.current = 0;
    setTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  useEffect(() => registerStop("listen", stop), [registerStop, stop]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      const nextDuration = resolveDuration(trackRef.current, audio.duration || 0);
      durationRef.current = nextDuration;
      setDuration(nextDuration);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  const playTrack = useCallback(
    (next: ListenTrack, autoplay = true) => {
      const audio = audioRef.current;
      if (!audio) return;

      claim("listen");
      trackEvent("listen_quran_play", { surah: next.surah });
      trackRef.current = next;

      const sourceChanged = audio.src !== next.url;
      if (sourceChanged) {
        audio.src = next.url;
        audio.load();
        durationRef.current = 0;
        setCurrentTime(0);
        setDuration(0);
      } else {
        // Re-opening the same surah must not wipe the loaded metadata. The
        // element has not reloaded, so no new loadedmetadata event will fire.
        const nextDuration = resolveDuration(next, audio.duration || 0);
        durationRef.current = nextDuration;
        setCurrentTime(audio.currentTime || 0);
        setDuration(nextDuration);
      }
      audio.playbackRate = playbackRate;

      setTrack(next);

      if (autoplay) {
        void audio.play().catch(() => setIsPlaying(false));
      }
    },
    [claim, playbackRate],
  );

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
    const maxDuration = durationRef.current || audio.duration || 0;
    const next = Math.max(0, Math.min(maxDuration, time));
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const skip = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDuration = durationRef.current || audio.duration || 0;
    const next = Math.max(
      0,
      Math.min(maxDuration || Number.MAX_SAFE_INTEGER, audio.currentTime + seconds),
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

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  return (
    <ListenAudioContext.Provider
      value={{
        track,
        isPlaying,
        currentTime,
        duration,
        isMuted,
        playbackRate,
        playTrack,
        stop,
        toggle,
        seek,
        skip,
        toggleMute,
        setPlaybackRate,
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
