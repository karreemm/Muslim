"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { wordAudioUrlForKey } from "@/lib/recitation/wordAudio";

export type WordAudioStatus = "idle" | "loading" | "playing" | "error";

export interface WordAudioController {
  activeKey: string | null;
  status: WordAudioStatus;
  errorKey: string | null;
  play: (key: string) => void;
  stop: () => void;
  toggle: (key: string) => void;
}

export function useWordAudio(): WordAudioController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [status, setStatus] = useState<WordAudioStatus>("idle");
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const cleanupAudio = useCallback(() => {
    const audio = audioRef.current;
    audioRef.current = null;
    if (!audio) return;
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }, []);

  const stop = useCallback(() => {
    cleanupAudio();
    activeKeyRef.current = null;
    setActiveKey(null);
    setStatus("idle");
    setErrorKey(null);
  }, [cleanupAudio]);

  const play = useCallback(
    (key: string) => {
      const url = wordAudioUrlForKey(key);
      if (!url) {
        cleanupAudio();
        activeKeyRef.current = null;
        setActiveKey(null);
        setErrorKey(key);
        setStatus("error");
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        cleanupAudio();
        activeKeyRef.current = null;
        setActiveKey(null);
        setErrorKey(key);
        setStatus("error");
        return;
      }

      cleanupAudio();
      activeKeyRef.current = key;
      setActiveKey(key);
      setErrorKey(null);
      setStatus("loading");

      if (typeof Audio === "undefined") {
        activeKeyRef.current = null;
        setActiveKey(null);
        setErrorKey(key);
        setStatus("error");
        return;
      }

      const audio = new Audio();
      audio.preload = "auto";
      audio.src = url;
      audioRef.current = audio;

      const isCurrent = () => audioRef.current === audio;
      const fail = () => {
        if (!isCurrent()) return;
        cleanupAudio();
        activeKeyRef.current = null;
        setActiveKey(null);
        setErrorKey(key);
        setStatus("error");
      };

      audio.onplaying = () => {
        if (isCurrent()) setStatus("playing");
      };
      audio.onended = () => {
        if (!isCurrent()) return;
        cleanupAudio();
        activeKeyRef.current = null;
        setActiveKey(null);
        setStatus("idle");
        setErrorKey(null);
      };
      audio.onerror = fail;

      try {
        const promise = audio.play();
        if (promise && typeof promise.catch === "function") {
          void promise.catch(fail);
        }
      } catch {
        fail();
      }
    },
    [cleanupAudio],
  );

  const toggle = useCallback(
    (key: string) => {
      if (activeKeyRef.current === key) {
        stop();
      } else {
        play(key);
      }
    },
    [play, stop],
  );

  useEffect(() => {
    return () => {
      cleanupAudio();
      activeKeyRef.current = null;
    };
  }, [cleanupAudio]);

  return { activeKey, status, errorKey, play, stop, toggle };
}
