export const RECITATION_ENABLED =
  process.env.NEXT_PUBLIC_RECITATION === "1";

export const RECITATION_ASSET_BASE =
  process.env.NEXT_PUBLIC_RECITATION_ASSET_BASE ?? "/tilawa/v3/";

export const RECITATION_ORT_VERSION = "1.30.0";

/**
 * Lite on phones/tablets, full on desktop. The tier is never shown in the
 * normal UI; both model sets are self-hosted.
 */
export const RECITATION_TIER = "auto" as const;

export const RECITATION_GUIDE_KEY = "recitationGuideVisible";
