import type {
  CheckerState,
  MaddDetail,
  PronunciationErrorClass,
} from "@tilawa/core";
import type { WordStatus } from "@/lib/recitation/matching/status";

/**
 * Pronunciation Mode classes emitted by Tilawa v5. Kept explicit so stored
 * history can validate notes without trusting persisted JSON.
 */
export const PRONUNCIATION_ERROR_CLASSES = [
  "short_vowel",
  "long_vowel",
  "vowel_length",
  "consonant_h_ha",
  "consonant_ain_hamza",
  "consonant_sad_sin",
  "consonant_dad_dal",
  "consonant_ta_ta",
  "consonant_qaf_kaf",
  "consonant_dhal_zay",
  "consonant_tha_sin",
  "consonant_zha_dhal",
  "consonant_kha_ha",
  "consonant_shin_sin",
  "missing_shadda",
  "madd_natural",
  "tafkheem",
  "ghunna",
  "qalqalah",
] as const satisfies readonly PronunciationErrorClass[];

export type PronunciationNoteState = Exclude<CheckerState, "suspected">;

export interface PronunciationNote {
  id: string;
  /** Expected-word key: `surah:ayah:word`. */
  key: string;
  errorClass: PronunciationErrorClass;
  state: PronunciationNoteState;
  confidence: number;
  expected?: string;
  observed?: string;
  madd?: MaddDetail;
  occurrence?: number;
  timeMs: number;
}

export function isPronunciationErrorClass(
  value: string,
): value is PronunciationErrorClass {
  return (PRONUNCIATION_ERROR_CLASSES as readonly string[]).includes(value);
}

function compareWordKeys(left: string, right: string) {
  const [ls, la, lw] = left.split(":").map(Number);
  const [rs, ra, rw] = right.split(":").map(Number);
  return ls - rs || la - ra || lw - rw;
}

/** Confirmed notes only; suspected, resolved, and uncertain events are hidden. */
export function confirmedPronunciationNotes(
  notes: ReadonlyMap<string, PronunciationNote>,
): PronunciationNote[] {
  return [...notes.values()]
    .filter((note) => note.state === "confirmed")
    .sort(
      (left, right) =>
        compareWordKeys(left.key, right.key) ||
        left.timeMs - right.timeMs ||
        left.id.localeCompare(right.id),
    );
}

export function confirmedPronunciationNotesForWord(
  notes: ReadonlyMap<string, PronunciationNote>,
  key: string,
): PronunciationNote[] {
  return confirmedPronunciationNotes(notes).filter((note) => note.key === key);
}

export function confirmedPronunciationNoteKeys(
  notes: ReadonlyMap<string, PronunciationNote>,
): Set<string> {
  const keys = new Set<string>();
  for (const note of notes.values()) {
    if (note.state === "confirmed") keys.add(note.key);
  }
  return keys;
}

export function hasConfirmedPronunciationNote(
  notes: ReadonlyMap<string, PronunciationNote>,
  key: string,
): boolean {
  for (const note of notes.values()) {
    if (note.state === "confirmed" && note.key === key) return true;
  }
  return false;
}

/**
 * A confirmed pronunciation/tajweed error counts as an incorrect word unless
 * a memorization issue already gives it a stronger status.
 */
export function effectiveWordStatus(
  status: WordStatus,
  hasPronunciationIssue: boolean,
): WordStatus {
  if (
    hasPronunciationIssue &&
    (status === "pending" || status === "correct")
  ) {
    return "wrong";
  }
  return status;
}
