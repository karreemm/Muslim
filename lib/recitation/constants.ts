export const RECITATION_ENABLED =
  process.env.NEXT_PUBLIC_RECITATION === "1";

export const RECITATION_ASSET_BASE =
  process.env.NEXT_PUBLIC_RECITATION_ASSET_BASE ?? "/tilawa/v3/";

export const RECITATION_ORT_VERSION = "1.30.0";

/**
 * ONNX Runtime's `.mjs` loader must be served as JavaScript. Hugging Face
 * serves small text files as text/plain, which browsers reject for dynamic
 * module import, so external asset bases default to jsDelivr's npm copy of the
 * exact pinned onnxruntime-web version. Override with
 * NEXT_PUBLIC_RECITATION_ORT_BASE if you host the runtime yourself.
 */
const ortBase = (
  process.env.NEXT_PUBLIC_RECITATION_ORT_BASE?.trim() ||
  (/^https?:\/\//i.test(RECITATION_ASSET_BASE.trim())
    ? `https://cdn.jsdelivr.net/npm/onnxruntime-web@${RECITATION_ORT_VERSION}/dist/`
    : `/tilawa/v3/runtime/ort/${RECITATION_ORT_VERSION}/`)
).trim();

export const RECITATION_ORT_BASE = ortBase.endsWith("/") ? ortBase : `${ortBase}/`;

/**
 * Lite on phones/tablets, full on desktop. The tier is never shown in the
 * normal UI; both model sets are self-hosted.
 */
export const RECITATION_TIER = "auto" as const;

export const RECITATION_GUIDE_KEY = "recitationGuideVisible";

/** Minimum wait for the final word's checker/verifier events before auto-finishing. */
export const RECITATION_AUTO_FINISH_SETTLE_MS = 1000;
/** Silence after the final word before the microphone is stopped automatically. */
export const RECITATION_AUTO_FINISH_SILENCE_MS = 3000;
/** Input level above which microphone audio counts as active recitation. */
export const RECITATION_SOUND_LEVEL_THRESHOLD = 0.05;
/** Number of recent audio-level samples shown in the live waveform. */
export const RECITATION_WAVEFORM_BARS = 96;
