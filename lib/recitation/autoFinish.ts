import type { RecitationState } from "@/lib/recitation/engine/tilawaReducer";
import {
  effectiveWordStatus,
  hasConfirmedPronunciationNote,
} from "@/lib/recitation/matching/pronunciation";

/** True once the final expected word of the selected passage is correct. */
export function isFinalWordComplete(state: RecitationState): boolean {
  if (state.order.length === 0) return false;
  const lastKey = state.order[state.order.length - 1];
  const word = state.words.get(lastKey);
  if (!word) return false;
  const status = effectiveWordStatus(
    word.status,
    hasConfirmedPronunciationNote(state.pronunciationNotes, lastKey),
  );
  return status === "correct" && state.reachedIndex >= state.order.length - 1;
}
