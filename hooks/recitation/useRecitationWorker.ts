"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CapabilityEvent,
  CheckerEvent,
  EngineEvent,
  LoadProgress,
  TilawaModelInfo,
} from "@tilawa/core";
import {
  RECITATION_ASSET_BASE,
  RECITATION_ORT_BASE,
  RECITATION_TIER,
} from "@/lib/recitation/constants";
import type {
  WorkerRequest,
  WorkerResponse,
} from "@/lib/recitation/engine/protocol";

const ASSET_BASE = RECITATION_ASSET_BASE.endsWith("/")
  ? RECITATION_ASSET_BASE
  : `${RECITATION_ASSET_BASE}/`;

export type RecitationWorkerStatus =
  | "idle"
  | "loading"
  | "ready"
  | "listening"
  | "ending"
  | "ended"
  | "error";

interface UseRecitationWorkerOptions {
  onEvent?: (event: EngineEvent) => void;
  onEnded?: (events: EngineEvent[], mistakes: CheckerEvent[]) => void;
}

export function useRecitationWorker(
  options: UseRecitationWorkerOptions = {},
) {
  const [status, setStatus] = useState<RecitationWorkerStatus>("idle");
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [model, setModel] = useState<TilawaModelInfo | null>(null);
  const [capabilities, setCapabilities] =
    useState<CapabilityEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const callbacksRef = useRef(options);
  const endRequestRef = useRef<{
    resolve: () => void;
    reject: (error: Error) => void;
  } | null>(null);
  const readyRef = useRef<{
    resolve: () => void;
    reject: (error: Error) => void;
  } | null>(null);
  const initPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    callbacksRef.current = options;
  }, [options]);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(
      new URL(
        "../../lib/recitation/engine/engine.worker.ts",
        import.meta.url,
      ),
      { type: "module" },
    );

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;

      switch (message.type) {
        case "progress":
          setProgress(message);
          setStatus("loading");
          break;
        case "ready":
          setModel(message.model);
          setCapabilities(message.capabilities);
          setProgress(null);
          setStatus("ready");
          readyRef.current?.resolve();
          readyRef.current = null;
          break;
        case "started":
          setStatus("listening");
          break;
        case "event":
          callbacksRef.current.onEvent?.(message.event);
          break;
        case "ended":
          setStatus("ended");
          callbacksRef.current.onEnded?.(message.events, message.mistakes);
          endRequestRef.current?.resolve();
          endRequestRef.current = null;
          break;
        case "disposed":
          setStatus("idle");
          break;
        case "error":
          setStatus("error");
          setError(message.message);
          readyRef.current?.reject(new Error(message.message));
          readyRef.current = null;
          endRequestRef.current?.reject(new Error(message.message));
          endRequestRef.current = null;
          break;
      }
    };

    worker.onerror = (event) => {
      const message = event.message || "The recitation worker stopped.";
      setStatus("error");
      setError(message);
      readyRef.current?.reject(new Error(message));
      readyRef.current = null;
      endRequestRef.current?.reject(new Error(message));
      endRequestRef.current = null;
    };

    workerRef.current = worker;
    return worker;
  }, []);

  const init = useCallback(() => {
    if (status === "ready") return Promise.resolve();
    if (initPromiseRef.current) return initPromiseRef.current;

    setError(null);
    setStatus("loading");

    const promise = new Promise<void>((resolve, reject) => {
      readyRef.current = { resolve, reject };
      ensureWorker().postMessage({
        type: "init",
        assetBase: ASSET_BASE,
        wasmPaths: RECITATION_ORT_BASE,
        tier: RECITATION_TIER,
      } satisfies WorkerRequest);
    }).finally(() => {
      initPromiseRef.current = null;
    });

    initPromiseRef.current = promise;
    return promise;
  }, [ensureWorker, status]);

  const start = useCallback(
    (
      surah: number,
      fromAyah: number,
      toAyah: number,
      pronunciation: boolean,
    ) => {
      setError(null);
      ensureWorker().postMessage({
        type: "start",
        surah,
        fromAyah,
        toAyah,
        pronunciation,
      } satisfies WorkerRequest);
    },
    [ensureWorker],
  );

  const pushAudio = useCallback(
    (samples: Float32Array, sampleRate: number) => {
      const worker = workerRef.current;
      if (!worker) return;

      const buffer = samples.buffer;
      const transfer =
        buffer instanceof ArrayBuffer ? [buffer] : undefined;
      worker.postMessage(
        { type: "audio", samples, sampleRate } satisfies WorkerRequest,
        transfer ? { transfer } : undefined,
      );
    },
    [],
  );

  const end = useCallback(() => {
    const worker = workerRef.current;
    if (!worker) return Promise.resolve();

    setStatus("ending");
    return new Promise<void>((resolve, reject) => {
      endRequestRef.current = { resolve, reject };
      worker.postMessage({ type: "end" } satisfies WorkerRequest);
    });
  }, []);

  const dispose = useCallback(() => {
    workerRef.current?.postMessage({
      type: "dispose",
    } satisfies WorkerRequest);
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      readyRef.current?.reject(new Error("Recitation unmounted"));
      readyRef.current = null;
      initPromiseRef.current = null;
      endRequestRef.current?.reject(new Error("Recitation unmounted"));
      endRequestRef.current = null;
    };
  }, []);

  return {
    status,
    progress,
    model,
    capabilities,
    error,
    init,
    start,
    pushAudio,
    end,
    dispose,
  };
}
