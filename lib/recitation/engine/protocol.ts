import type {
  CapabilityEvent,
  CheckerEvent,
  EngineEvent,
  LoadStage,
  TilawaModelInfo,
} from "@tilawa/core";

export type RecitationTier = "auto" | "full" | "lite";

export type WorkerRequest =
  | {
      type: "init";
      assetBase: string;
      wasmPaths?: string;
      tier?: RecitationTier;
    }
  | {
      type: "start";
      surah: number;
      fromAyah: number;
      toAyah: number;
      pronunciation: boolean;
    }
  | {
      type: "audio";
      samples: Float32Array;
      sampleRate: number;
    }
  | { type: "end" }
  | { type: "dispose" };

export type WorkerResponse =
  | {
      type: "progress";
      stage: LoadStage;
      loaded: number;
      total: number;
      fraction: number;
      fromCache: boolean;
    }
  | {
      type: "ready";
      model: TilawaModelInfo;
      capabilities: CapabilityEvent;
    }
  | {
      type: "started";
      sessionId: string;
    }
  | {
      type: "event";
      event: EngineEvent;
    }
  | {
      type: "ended";
      events: EngineEvent[];
      mistakes: CheckerEvent[];
    }
  | {
      type: "error";
      message: string;
      name?: string;
    }
  | { type: "disposed" };
