/// <reference lib="webworker" />

import type { TilawaSession } from "@tilawa/core";
import { createTilawa, type Tilawa } from "@tilawa/core/web";
import type { WorkerRequest, WorkerResponse } from "./protocol";

type WorkerScope = {
  postMessage: (message: WorkerResponse) => void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

const scope = self as unknown as WorkerScope;

let tilawa: Tilawa | null = null;
let session: TilawaSession | null = null;

function post(message: WorkerResponse) {
  scope.postMessage(message);
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function init(request: Extract<WorkerRequest, { type: "init" }>) {
  if (tilawa) {
    post({
      type: "ready",
      model: tilawa.model,
      capabilities: tilawa.capabilities,
    });
    return;
  }

  tilawa = await createTilawa({
    telemetry: false,
    tier: request.tier ?? "auto",
    assetBase: request.assetBase,
    wasmPaths: request.wasmPaths,
    onProgress: (progress) => {
      post({ type: "progress", ...progress });
    },
  });

  post({
    type: "ready",
    model: tilawa.model,
    capabilities: tilawa.capabilities,
  });
}

function start(request: Extract<WorkerRequest, { type: "start" }>) {
  if (!tilawa) throw new Error("The recitation model is not ready");
  if (session) throw new Error("A recitation session is already active");

  // Pronunciation Mode needs the loaded V5 word verifier. If an older mirror
  // omits it, keep memorization working without partial/noisy hints.
  const pronunciation =
    request.pronunciation && Boolean(tilawa.model.wordVerifier);

  const nextSession = tilawa.startMemorization(
    {
      surah: request.surah,
      fromAyah: request.fromAyah,
      toAyah: request.toAyah,
    },
    {
      confirm: { after: "next-word" },
      countSelfCorrections: false,
      minConfidence: 0.6,
      pronunciation,
    },
  );

  session = nextSession;
  nextSession.subscribe((event) => {
    post({ type: "event", event });
  });
  post({ type: "started", sessionId: nextSession.id });
}

async function end() {
  if (!session) throw new Error("No recitation session is active");

  const events = await session.end();
  const mistakes = session.mistakes();
  post({ type: "ended", events, mistakes });
  session.dispose();
  session = null;
}

async function dispose() {
  session?.dispose();
  session = null;
  if (tilawa) {
    await tilawa.dispose();
    tilawa = null;
  }
  post({ type: "disposed" });
}

scope.onmessage = async (event) => {
  const request = event.data;

  try {
    switch (request.type) {
      case "init":
        await init(request);
        break;
      case "start":
        start(request);
        break;
      case "audio":
        if (!session) throw new Error("No recitation session is active");
        await session.pushAudio(request.samples, request.sampleRate);
        break;
      case "end":
        await end();
        break;
      case "dispose":
        await dispose();
        break;
    }
  } catch (error) {
    post({
      type: "error",
      message: errorMessage(error),
      name: error instanceof Error ? error.name : undefined,
    });
  }
};
