import type { WordRef } from "@tilawa/core";

export type WordStatus =
  | "pending"
  | "correct"
  | "wrong"
  | "missed"
  | "unclear";

export interface WordState {
  status: WordStatus;
  /** The real page glyphs are visible. */
  revealed: boolean;
  /** The most recent correct word; exactly one at a time. */
  lastRecited: boolean;
  /** Revealed by a tap or "Show next word"; does not change the score. */
  hinted: boolean;
  confidence: number;
  mistakeId?: string;
  errorClass?: string;
  /** A gap marked missed by position tracking, not yet confirmed by the checker. */
  provisional?: boolean;
}

export function wordKey(ref: Pick<WordRef, "surah" | "ayah" | "word">): string {
  return `${ref.surah}:${ref.ayah}:${ref.word}`;
}
