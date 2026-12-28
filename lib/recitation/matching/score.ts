import type { RecitationState } from "@/lib/recitation/engine/tilawaReducer";
import {
  confirmedPronunciationNoteKeys,
  confirmedPronunciationNotes,
  effectiveWordStatus,
} from "@/lib/recitation/matching/pronunciation";

export const SCORE_WEIGHTS = {
  correct: 1,
  unclear: 0.5,
  extra: -0.5,
} as const;

export interface ScoreBreakdown {
  correct: number;
  unclear: number;
  wrong: number;
  missed: number;
  extra: number;
  notAttempted: number;
  hints: number;
  pronunciationNotes: number;
  total: number;
  attemptedWords: number;
  score: number | null;
  incomplete: boolean;
  noMistakes: boolean;
}

function lastAttemptedIndex(state: RecitationState) {
  let last = -1;

  state.order.forEach((key, index) => {
    const word = state.words.get(key);
    if (!word) return;
    if (word.status !== "pending" || state.observed.has(key)) last = index;
  });

  return last;
}

export function scoreRecitation(state: RecitationState): ScoreBreakdown {
  const total = state.order.length;
  const lastIndex = lastAttemptedIndex(state);
  const attemptedWords = lastIndex + 1;

  let correct = 0;
  let unclear = 0;
  let wrong = 0;
  let missed = 0;
  let hints = 0;
  const noteKeys = confirmedPronunciationNoteKeys(state.pronunciationNotes);

  state.order.forEach((key, index) => {
    const word = state.words.get(key);
    if (!word) return;

    if (word.hinted) hints += 1;
    if (index > lastIndex) return;

    const status = effectiveWordStatus(word.status, noteKeys.has(key));

    switch (status) {
      case "correct":
        correct += 1;
        break;
      case "unclear":
        unclear += 1;
        break;
      case "wrong":
        wrong += 1;
        break;
      case "missed":
        missed += 1;
        break;
      case "pending":
        // A word left pending inside the attempted range was skipped; count it
        // so the breakdown always adds up to the score denominator.
        missed += 1;
        break;
      default:
        break;
    }
  });

  const extra = state.extras.length;
  const pronunciationNotes = confirmedPronunciationNotes(
    state.pronunciationNotes,
  ).length;
  const notAttempted = Math.max(0, total - attemptedWords);
  const score =
    attemptedWords === 0
      ? null
      : Math.round(
          Math.max(
            0,
            (correct +
              SCORE_WEIGHTS.unclear * unclear +
              SCORE_WEIGHTS.extra * extra) /
              attemptedWords,
          ) *
            1000,
        ) / 10;

  return {
    correct,
    unclear,
    wrong,
    missed,
    extra,
    notAttempted,
    hints,
    pronunciationNotes,
    total,
    attemptedWords,
    score,
    incomplete: attemptedWords < total,
    noMistakes: wrong + missed + extra === 0,
  };
}
