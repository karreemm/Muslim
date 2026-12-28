"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioSession } from "@/context/audio/AudioSessionContext";
import { RECITATION_WAVEFORM_BARS } from "@/lib/recitation/constants";

type AudioHandler = (samples: Float32Array, sampleRate: number) => void;
type LevelHandler = (level: number) => void;

interface CaptureResources {
  context: AudioContext;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  worklet: AudioWorkletNode;
  gain: GainNode;
}

export function useMicCapture() {
  const { claim, release, registerStop } = useAudioSession();
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resourcesRef = useRef<CaptureResources | null>(null);
  const onAudioRef = useRef<AudioHandler | null>(null);
  const onLevelRef = useRef<LevelHandler | null>(null);
  const waveformRef = useRef<number[]>(
    Array.from({ length: RECITATION_WAVEFORM_BARS }, () => 0),
  );
  const waveformListenersRef = useRef<Set<() => void>>(new Set());

  const notifyWaveform = useCallback(() => {
    for (const listener of waveformListenersRef.current) listener();
  }, []);

  const resetWaveform = useCallback(() => {
    waveformRef.current = Array.from(
      { length: RECITATION_WAVEFORM_BARS },
      () => 0,
    );
    notifyWaveform();
  }, [notifyWaveform]);

  const pushWaveformLevel = useCallback((level: number) => {
    waveformRef.current = [
      ...waveformRef.current.slice(1),
      level,
    ];
    notifyWaveform();
  }, [notifyWaveform]);

  const subscribeWaveform = useCallback((listener: () => void) => {
    waveformListenersRef.current.add(listener);
    return () => {
      waveformListenersRef.current.delete(listener);
    };
  }, []);

  const getWaveformSnapshot = useCallback(() => waveformRef.current, []);

  const stop = useCallback(async () => {
    const resources = resourcesRef.current;
    resourcesRef.current = null;
    setActive(false);
    resetWaveform();

    if (resources) {
      resources.worklet.port.onmessage = null;
      resources.source.disconnect();
      resources.worklet.disconnect();
      resources.gain.disconnect();
      for (const track of resources.stream.getTracks()) track.stop();
      await resources.context.close().catch(() => {});
    }

    release("recitation");
  }, [release, resetWaveform]);

  const start = useCallback(
    async (onAudio: AudioHandler, onLevel: LevelHandler) => {
      if (resourcesRef.current) return;

      onAudioRef.current = onAudio;
      onLevelRef.current = onLevel;
      setError(null);
      resetWaveform();
      claim("recitation");

      // Keep the microphone request and AudioContext inside the user gesture
      // as far as possible; iOS Safari requires both to start from a tap.
      const streamPromise = navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const context = new AudioContext();
      const resumePromise = context.resume();

      try {
        await context.audioWorklet.addModule(
          "/recitation/audio-capture.worklet.js",
        );
        const stream = await streamPromise;
        await resumePromise;

        const source = context.createMediaStreamSource(stream);
        const worklet = new AudioWorkletNode(context, "recitation-capture");
        const gain = context.createGain();
        gain.gain.value = 0;

        source.connect(worklet);
        worklet.connect(gain);
        gain.connect(context.destination);

        worklet.port.onmessage = (event: MessageEvent) => {
          const data = event.data as {
            type?: string;
            samples?: Float32Array;
            rms?: number;
          };
          if (data.type !== "audio" || !data.samples) return;
          onAudioRef.current?.(data.samples, context.sampleRate);
          if (typeof data.rms === "number") {
            const normalized = Math.min(1, data.rms * 8);
            pushWaveformLevel(normalized);
            onLevelRef.current?.(normalized);
          }
        };

        resourcesRef.current = { context, stream, source, worklet, gain };
        setActive(true);
      } catch (error) {
        for (const track of await streamPromise
          .then((stream) => stream.getTracks())
          .catch(() => [])) {
          track.stop();
        }
        await context.close().catch(() => {});
        release("recitation");
        setActive(false);
        resetWaveform();

        const name = error instanceof Error ? error.name : "";
        setError(
          name === "NotAllowedError"
            ? "Microphone access was denied."
            : name === "NotFoundError"
              ? "No microphone was found."
              : "The microphone could not be started.",
        );
        throw error;
      }
    },
    [claim, pushWaveformLevel, release, resetWaveform],
  );

  useEffect(() => {
    const unregister = registerStop("recitation", () => {
      void stop();
    });
    return unregister;
  }, [registerStop, stop]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") void stop();
    };
    const handlePageHide = () => {
      void stop();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [stop]);

  useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  return {
    active,
    error,
    start,
    stop,
    subscribeWaveform,
    getWaveformSnapshot,
  };
}
