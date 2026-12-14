"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioSession } from "@/context/audio/AudioSessionContext";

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
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const resourcesRef = useRef<CaptureResources | null>(null);
  const onAudioRef = useRef<AudioHandler | null>(null);
  const onLevelRef = useRef<LevelHandler | null>(null);

  const stop = useCallback(async () => {
    const resources = resourcesRef.current;
    resourcesRef.current = null;
    setActive(false);
    setLevel(0);

    if (resources) {
      resources.worklet.port.onmessage = null;
      resources.source.disconnect();
      resources.worklet.disconnect();
      resources.gain.disconnect();
      for (const track of resources.stream.getTracks()) track.stop();
      await resources.context.close().catch(() => {});
    }

    release("recitation");
  }, [release]);

  const start = useCallback(
    async (onAudio: AudioHandler, onLevel: LevelHandler) => {
      if (resourcesRef.current) return;

      onAudioRef.current = onAudio;
      onLevelRef.current = onLevel;
      setError(null);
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
            onLevelRef.current?.(Math.min(1, data.rms * 8));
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
    [claim, release],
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

  return { active, level, error, start, stop };
}
