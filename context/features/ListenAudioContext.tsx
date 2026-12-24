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
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { trackEvent } from "@/lib/analytics/client";
import { getCachedAudioBlobUrl } from "@/lib/offline/audio";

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

const LISTEN_SESSION_KEY = "muslim-listen-session-v1";
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24;

interface ListenSessionSnapshot {
  track: ListenTrack;
  currentTime: number;
  wasPlaying: boolean;
  savedAt: number;
}

function isValidListenTrack(value: unknown): value is ListenTrack {
  if (!value || typeof value !== "object") return false;
  const track = value as Partial<ListenTrack>;
  return (
    typeof track.editionId === "string" &&
    typeof track.surah === "number" &&
    typeof track.url === "string" &&
    typeof track.reciterNameAr === "string" &&
    typeof track.reciterNameEn === "string" &&
    typeof track.rewayaAr === "string" &&
    typeof track.rewayaEn === "string" &&
    typeof track.styleAr === "string" &&
    typeof track.styleEn === "string" &&
    typeof track.surahNameAr === "string" &&
    typeof track.surahNameEn === "string"
  );
}

function readListenSession(): ListenSessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(LISTEN_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const snapshot = parsed as Partial<ListenSessionSnapshot>;
    if (
      !isValidListenTrack(snapshot.track) ||
      typeof snapshot.savedAt !== "number" ||
      Date.now() - snapshot.savedAt > SESSION_MAX_AGE_MS
    ) {
      return null;
    }
    return {
      track: snapshot.track,
      currentTime:
        typeof snapshot.currentTime === "number" &&
        Number.isFinite(snapshot.currentTime)
          ? Math.max(0, snapshot.currentTime)
          : 0,
      wasPlaying: Boolean(snapshot.wasPlaying),
      savedAt: snapshot.savedAt,
    };
  } catch {
    return null;
  }
}

function writeListenSession(snapshot: ListenSessionSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      LISTEN_SESSION_KEY,
      JSON.stringify(snapshot),
    );
  } catch {
    // Session storage can be unavailable in private mode.
  }
}

function clearListenSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(LISTEN_SESSION_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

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
  const playRequestRef = useRef(0);
  const blobUrlRef = useRef<string | null>(null);
  const blobSourceUrlRef = useRef<string | null>(null);
  const pendingAutoplayRef = useRef(false);
  const lastSessionSaveRef = useRef(0);
  const [track, setTrack] = useState<ListenTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const playbackRateRef = useRef(playbackRate);
  const { claim, registerStop } = useAudioSession();
  const { isOnline } = useOffline();
  const { hasListenSurahAudio } = useOfflineAudio();

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  const saveSession = useCallback(() => {
    const currentTrack = trackRef.current;
    if (!currentTrack) return;
    const audio = audioRef.current;
    const playing = Boolean(
      pendingAutoplayRef.current ||
        (audio &&
          !audio.paused &&
          !audio.ended &&
          audio.readyState > 0),
    );
    writeListenSession({
      track: currentTrack,
      currentTime:
        audio && Number.isFinite(audio.currentTime)
          ? Math.max(0, audio.currentTime)
          : 0,
      wasPlaying: playing,
      savedAt: Date.now(),
    });
  }, []);

  const startPlayback = useCallback(
    (requestId: number, audio: HTMLAudioElement, mayRetry: boolean) => {
      const attempt = (retry: boolean) => {
        if (requestId !== playRequestRef.current) return;
        let promise: Promise<void> | undefined;
        try {
          promise = audio.play();
        } catch (error) {
          handlePlayFailure(error, retry);
          return;
        }
        if (!promise) return;
        promise
          .then(() => {
            if (requestId !== playRequestRef.current) return;
            pendingAutoplayRef.current = false;
            saveSession();
          })
          .catch((error: unknown) => {
            if (requestId !== playRequestRef.current) return;
            handlePlayFailure(error, retry);
          });
      };

      const handlePlayFailure = (error: unknown, canRetry: boolean) => {
        const name =
          error instanceof DOMException
            ? error.name
            : typeof error === "object" && error !== null && "name" in error
              ? String((error as { name?: unknown }).name)
              : "";
        if (canRetry && name === "AbortError") {
          window.setTimeout(() => attempt(false), 80);
          return;
        }
        if (name === "NotAllowedError") {
          pendingAutoplayRef.current = true;
        }
        setIsPlaying(false);
      };

      attempt(mayRetry);
    },
    [saveSession],
  );

  // If autoplay is blocked after a reload/offline navigation, resume on the
  // first user interaction instead of leaving the player stuck at 0:00.
  useEffect(() => {
    const resume = () => {
      if (!pendingAutoplayRef.current) return;
      const audio = audioRef.current;
      if (!audio || !trackRef.current) return;
      pendingAutoplayRef.current = false;
      const requestId = ++playRequestRef.current;
      startPlayback(requestId, audio, true);
    };
    window.addEventListener("pointerdown", resume, { passive: true });
    window.addEventListener("keydown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, [startPlayback]);

  const stop = useCallback(() => {
    playRequestRef.current += 1;
    pendingAutoplayRef.current = false;
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    trackRef.current = null;
    durationRef.current = 0;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
      blobSourceUrlRef.current = null;
    }
    clearListenSession();
    setTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  useEffect(() => registerStop("listen", stop), [registerStop, stop]);

  // Restore the player after a route change/reload (including offline route
  // shells, which have to be loaded as full documents).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const snapshot = readListenSession();
    if (!snapshot) return;
    let cancelled = false;
    const requestId = ++playRequestRef.current;
    trackRef.current = snapshot.track;
    setTrack(snapshot.track);
    setDuration(resolveDuration(snapshot.track, 0));
    setCurrentTime(snapshot.currentTime);
    audio.playbackRate = playbackRateRef.current;

    const restoreSource = async () => {
      let blobUrl: string | null = null;
      if (typeof caches !== "undefined") {
        blobUrl = await getCachedAudioBlobUrl(snapshot.track.url).catch(
          () => null,
        );
      }
      if (cancelled || requestId !== playRequestRef.current) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        return;
      }
      let sourceUrl = snapshot.track.url;
      if (blobUrl) {
        blobUrlRef.current = blobUrl;
        blobSourceUrlRef.current = snapshot.track.url;
        sourceUrl = blobUrl;
      }
      audio.src = sourceUrl;
      audio.load();
      if (snapshot.currentTime > 0) {
        audio.addEventListener(
          "loadedmetadata",
          () => {
            if (cancelled || requestId !== playRequestRef.current) return;
            try {
              audio.currentTime = snapshot.currentTime;
            } catch {
              // Ignore invalid seek positions.
            }
          },
          { once: true },
        );
      }
      if (snapshot.wasPlaying) {
        pendingAutoplayRef.current = true;
        startPlayback(requestId, audio, true);
      }
    };
    void restoreSource();
    return () => {
      cancelled = true;
    };
  }, [startPlayback]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      setCurrentTime(audio.currentTime);
      const now = Date.now();
      if (now - lastSessionSaveRef.current > 1000) {
        lastSessionSaveRef.current = now;
        saveSession();
      }
    };
    const onMeta = () => {
      const nextDuration = resolveDuration(trackRef.current, audio.duration || 0);
      durationRef.current = nextDuration;
      setDuration(nextDuration);
    };
    const onPlay = () => {
      setIsPlaying(true);
      saveSession();
    };
    const onPause = () => {
      setIsPlaying(false);
      if (!pendingAutoplayRef.current) saveSession();
    };
    const onEnded = () => {
      setIsPlaying(false);
      saveSession();
    };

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
  }, [saveSession]);

  useEffect(() => {
    const handlePageHide = () => saveSession();
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") saveSession();
    };
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [saveSession]);

  useEffect(
    () => () => {
      playRequestRef.current += 1;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
        blobSourceUrlRef.current = null;
      }
    },
    [],
  );

  const playTrack = useCallback(
    (next: ListenTrack, autoplay = true) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (
        !isOnline &&
        !hasListenSurahAudio(next.surah, next.editionId)
      ) {
        return;
      }

      claim("listen");
      trackEvent("listen_quran_play", { surah: next.surah });
      const requestId = ++playRequestRef.current;
      pendingAutoplayRef.current = false;
      trackRef.current = next;
      setTrack(next);

      const applySource = (sourceUrl: string) => {
        if (requestId !== playRequestRef.current) return;
        const sourceChanged = audio.src !== sourceUrl;
        if (sourceChanged) {
          audio.src = sourceUrl;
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
          pendingAutoplayRef.current = true;
          startPlayback(requestId, audio, true);
        } else {
          saveSession();
        }
      };

      if (!isOnline) {
        const loadOfflineSource = async () => {
          if (
            blobSourceUrlRef.current === next.url &&
            blobUrlRef.current
          ) {
            applySource(blobUrlRef.current);
            return;
          }
          let blobUrl: string | null = null;
          if (typeof caches !== "undefined") {
            blobUrl = await getCachedAudioBlobUrl(next.url).catch(
              () => null,
            );
          }
          if (requestId !== playRequestRef.current) {
            if (blobUrl) URL.revokeObjectURL(blobUrl);
            return;
          }
          if (blobUrl) {
            const previous = blobUrlRef.current;
            blobUrlRef.current = blobUrl;
            blobSourceUrlRef.current = next.url;
            applySource(blobUrl);
            if (previous && previous !== blobUrl) {
              URL.revokeObjectURL(previous);
            }
            return;
          }
          applySource(next.url);
        };
        void loadOfflineSource();
      } else {
        if (
          blobSourceUrlRef.current !== next.url &&
          blobUrlRef.current
        ) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
          blobSourceUrlRef.current = null;
        }
        applySource(next.url);
      }
    },
    [
      claim,
      hasListenSurahAudio,
      isOnline,
      playbackRate,
      saveSession,
      startPlayback,
    ],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      const requestId = ++playRequestRef.current;
      pendingAutoplayRef.current = true;
      startPlayback(requestId, audio, true);
    } else {
      pendingAutoplayRef.current = false;
      audio.pause();
    }
  }, [startPlayback, track]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDuration = durationRef.current || audio.duration || 0;
    const next = Math.max(0, Math.min(maxDuration, time));
    audio.currentTime = next;
    setCurrentTime(next);
    saveSession();
  }, [saveSession]);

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
    saveSession();
  }, [saveSession]);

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
