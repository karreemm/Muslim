"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

export type AudioSource = "read" | "listen" | "radio" | "recitation";

type StopHandler = () => void;

interface AudioSessionContextValue {
  activeSource: AudioSource | null;
  claim: (source: AudioSource) => void;
  release: (source: AudioSource) => void;
  registerStop: (source: AudioSource, handler: StopHandler) => () => void;
}

const AudioSessionContext = createContext<AudioSessionContextValue | null>(null);

export function AudioSessionProvider({ children }: { children: React.ReactNode }) {
  const [activeSource, setActiveSource] = useState<AudioSource | null>(null);
  const stops = useRef(new Map<AudioSource, StopHandler>());

  const claim = useCallback((source: AudioSource) => {
    for (const [key, stop] of stops.current) {
      if (key !== source) stop();
    }
    setActiveSource(source);
  }, []);

  const release = useCallback((source: AudioSource) => {
    setActiveSource((current) => (current === source ? null : current));
  }, []);

  const registerStop = useCallback((source: AudioSource, handler: StopHandler) => {
    stops.current.set(source, handler);
    return () => {
      if (stops.current.get(source) === handler) {
        stops.current.delete(source);
      }
    };
  }, []);

  return (
    <AudioSessionContext.Provider
      value={{ activeSource, claim, release, registerStop }}
    >
      {children}
    </AudioSessionContext.Provider>
  );
}

export function useAudioSession() {
  const context = useContext(AudioSessionContext);
  if (!context) {
    throw new Error("useAudioSession must be used within an AudioSessionProvider");
  }
  return context;
}
