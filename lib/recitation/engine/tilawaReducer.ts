import type {
  CapabilityEvent,
  CheckerEvent,
  EngineEvent,
  PositionEvent,
  TrackerState,
  WordRef,
} from "@tilawa/core";
import type { ExpectedAyah } from "@/lib/recitation/data/quranWords.adapter";
import {
  isPronunciationErrorClass,
  type PronunciationNote,
} from "@/lib/recitation/matching/pronunciation";
import { wordKey, type WordState } from "@/lib/recitation/matching/status";

export interface ExtraWord {
  id: string;
  location: WordRef;
  confidence: number;
  at: number;
}

export interface RecitationState {
  expected: ExpectedAyah[];
  order: string[];
  indexByKey: ReadonlyMap<string, number>;
  words: Map<string, WordState>;
  observed: Set<string>;
  mistakes: Map<string, CheckerEvent>;
  /** Pronunciation/tajweed events kept separate from memorization word status. */
  pronunciationNotes: Map<string, PronunciationNote>;
  extras: ExtraWord[];
  lastRecitedKey: string | null;
  current: WordRef | null;
  trackerState: TrackerState | null;
  capabilities: CapabilityEvent | null;
  ended: boolean;
  /** Highest word index reached by a locked position. */
  reachedIndex: number;
}

export type RecitationAction =
  | { type: "reset"; expected: ExpectedAyah[] }
  | { type: "event"; event: EngineEvent }
  | { type: "reveal"; key: string }
  | { type: "finalize" }
  | { type: "ended" };

function pendingWord(): WordState {
  return {
    status: "pending",
    revealed: false,
    lastRecited: false,
    hinted: false,
    confidence: 0,
  };
}

export function createRecitationState(
  expected: ExpectedAyah[],
): RecitationState {
  const order = expected.flatMap((ayah) => ayah.words.map((word) => word.key));
  const indexByKey = new Map<string, number>();
  const words = new Map<string, WordState>();

  order.forEach((key, index) => {
    indexByKey.set(key, index);
    words.set(key, pendingWord());
  });

  return {
    expected,
    order,
    indexByKey,
    words,
    observed: new Set(),
    mistakes: new Map(),
    pronunciationNotes: new Map(),
    extras: [],
    lastRecitedKey: null,
    current: null,
    trackerState: null,
    capabilities: null,
    ended: false,
    reachedIndex: -1,
  };
}

function cloneState(state: RecitationState): RecitationState {
  const words = new Map<string, WordState>();
  for (const [key, word] of state.words) words.set(key, { ...word });

  return {
    ...state,
    words,
    observed: new Set(state.observed),
    mistakes: new Map(state.mistakes),
    pronunciationNotes: new Map(state.pronunciationNotes),
    extras: [...state.extras],
  };
}

function setLastRecited(state: RecitationState, key: string | null) {
  for (const word of state.words.values()) word.lastRecited = false;
  if (key) {
    const word = state.words.get(key);
    if (word) word.lastRecited = true;
  }
  state.lastRecitedKey = key;
}

function findPreviousCorrect(
  state: RecitationState,
  key: string,
): string | null {
  const index = state.indexByKey.get(key);
  if (index === undefined) return null;

  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidateKey = state.order[cursor];
    const word = state.words.get(candidateKey);
    if (word?.status === "correct" && word.revealed) return candidateKey;
  }

  return null;
}

function applyPosition(
  state: RecitationState,
  event: PositionEvent,
): RecitationState {
  const next = cloneState(state);
  next.trackerState = event.state;
  next.current = event.expected ?? event.observed[0]?.word ?? next.current;

  if (event.withdrawn?.length) {
    for (const ref of event.withdrawn) {
      const key = wordKey(ref);
      const word = next.words.get(key);
      if (!word) continue;
      next.words.set(key, pendingWord());
      next.observed.delete(key);
      if (next.lastRecitedKey === key) {
        setLastRecited(next, findPreviousCorrect(next, key));
      }
    }
  }

  // Held positions deliberately do not advance the reveal until the checker
  // releases the hold.
  if (event.hold || event.spanHold) return next;
  if (event.state !== "locked" || !event.observed[0]) return next;

  const candidate = event.observed[0];
  const startKey = wordKey(candidate.span.start);
  const endKey = wordKey(candidate.span.end);
  const start = next.indexByKey.get(startKey);
  const end = next.indexByKey.get(endKey);

  if (start === undefined || end === undefined) return next;

  const from = Math.max(0, Math.min(start, end));
  const to = Math.min(next.order.length - 1, Math.max(start, end));

  // A locked span that starts after the last reached word means the reciter
  // jumped over the words in between. Mark them missed provisionally; a later
  // resolved event can still turn them back to correct.
  if (next.reachedIndex + 1 < from) {
    for (let index = next.reachedIndex + 1; index < from; index += 1) {
      const key = next.order[index];
      const word = next.words.get(key);
      if (word?.status === "pending") {
        word.status = "missed";
        word.revealed = false;
        word.provisional = true;
      }
    }
  }

  for (let index = from; index <= to; index += 1) {
    const key = next.order[index];
    const word = next.words.get(key);
    if (!word) continue;

    next.observed.add(key);

    // A confirmed mistake is final against an overlapping observed span, and
    // an unclear omission is not silently turned into a correct word.
    if (
      word.status === "wrong" ||
      (word.status === "missed" && !word.provisional) ||
      word.status === "unclear"
    ) {
      continue;
    }
    if (word.status === "correct" && word.revealed) continue;

    word.status = "correct";
    word.revealed = true;
    word.hinted = false;
    word.provisional = false;
    word.confidence = candidate.confidence;
  }

  let lastInSpan: string | null = null;
  for (let index = to; index >= from; index -= 1) {
    const key = next.order[index];
    const word = next.words.get(key);
    if (word?.status === "correct" && word.revealed) {
      lastInSpan = key;
      break;
    }
  }

  if (lastInSpan) setLastRecited(next, lastInSpan);
  next.reachedIndex = Math.max(next.reachedIndex, to);
  return next;
}

function markSkippedRange(state: RecitationState, startKey: string) {
  const start = state.indexByKey.get(startKey);
  if (start === undefined) return;

  let firstObservedAfter = -1;
  for (let index = start + 1; index < state.order.length; index += 1) {
    const key = state.order[index];
    const word = state.words.get(key);
    if (
      state.observed.has(key) ||
      word?.status === "correct" ||
      word?.revealed
    ) {
      firstObservedAfter = index;
      break;
    }
  }

  // If nothing later was heard, only the reported word is missed.
  if (firstObservedAfter === -1) return;

  for (let index = start + 1; index < firstObservedAfter; index += 1) {
    const key = state.order[index];
    const word = state.words.get(key);
    if (!word || word.status === "correct" || word.status === "wrong") continue;
    word.status = "missed";
    word.revealed = false;
    word.provisional = false;
  }
}

function applyChecker(
  state: RecitationState,
  event: CheckerEvent,
): RecitationState {
  const next = cloneState(state);
  next.mistakes.set(event.id, event);

  if (isPronunciationErrorClass(event.errorClass)) {
    if (event.state !== "suspected") {
      next.pronunciationNotes.set(event.id, {
        id: event.id,
        key: wordKey(event.location),
        errorClass: event.errorClass,
        state: event.state,
        confidence: event.confidence,
        timeMs: event.timeMs,
        ...(event.expected !== undefined ? { expected: event.expected } : {}),
        ...(event.observed !== undefined ? { observed: event.observed } : {}),
        ...(event.madd ? { madd: event.madd } : {}),
        ...(event.occurrence !== undefined
          ? { occurrence: event.occurrence }
          : {}),
      });
    }
    return next;
  }

  if (event.errorClass === "added_word" && event.state === "confirmed") {
    if (!next.extras.some((extra) => extra.id === event.id)) {
      next.extras.push({
        id: event.id,
        location: event.location,
        confidence: event.confidence,
        at: event.timeMs,
      });
    }
    return next;
  }

  const key = wordKey(event.location);
  const word = next.words.get(key);
  if (!word) return next;

  word.confidence = event.confidence;
  word.mistakeId = event.id;
  word.errorClass = event.errorClass;

  if (event.state === "suspected") {
    if (
      event.due &&
      word.status !== "wrong" &&
      word.status !== "missed" &&
      word.status !== "unclear"
    ) {
      word.status = "unclear";
      word.revealed = false;
    }
    return next;
  }

  if (event.state === "confirmed") {
    if (event.errorClass === "wrong_word") {
      word.status = "wrong";
      word.revealed = false;
    } else if (
      event.errorClass === "omitted_word" ||
      event.errorClass === "skipped_passage"
    ) {
      word.status = "missed";
      word.revealed = false;
      if (event.errorClass === "skipped_passage") {
        markSkippedRange(next, key);
      }
    }
    word.provisional = false;
    if (next.lastRecitedKey === key) {
      setLastRecited(next, findPreviousCorrect(next, key));
    }
    return next;
  }

  if (event.state === "resolved") {
    const observed = next.observed.has(key);
    word.status = observed ? "correct" : "pending";
    word.revealed = observed;
    word.mistakeId = undefined;
    word.errorClass = undefined;
    word.provisional = false;
    if (observed) {
      setLastRecited(next, key);
    } else if (next.lastRecitedKey === key) {
      setLastRecited(next, findPreviousCorrect(next, key));
    }
    return next;
  }

  if (event.state === "uncertain") {
    if (word.status === "unclear") {
      word.revealed = false;
    } else if (next.observed.has(key)) {
      word.status = "correct";
      word.revealed = true;
      setLastRecited(next, key);
    } else if (word.status !== "correct") {
      word.status = "unclear";
      word.revealed = false;
      if (next.lastRecitedKey === key) {
        setLastRecited(next, findPreviousCorrect(next, key));
      }
    }
    word.provisional = false;
    return next;
  }

  return next;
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

export function finalizeRecitationState(
  state: RecitationState,
): RecitationState {
  const next = cloneState(state);
  const last = lastAttemptedIndex(next);

  for (let index = 0; index <= last; index += 1) {
    const key = next.order[index];
    const word = next.words.get(key);
    if (word?.status === "pending") {
      word.status = "missed";
      word.revealed = false;
      word.provisional = true;
    }
  }

  next.ended = true;
  return next;
}

export function recitationReducer(
  state: RecitationState,
  action: RecitationAction,
): RecitationState {
  switch (action.type) {
    case "reset":
      return createRecitationState(action.expected);
    case "finalize":
      return finalizeRecitationState(state);
    case "ended":
      return { ...state, ended: true };
    case "reveal": {
      const word = state.words.get(action.key);
      if (!word || word.status === "correct") return state;

      const next = cloneState(state);
      const target = next.words.get(action.key);
      if (!target) return state;
      target.revealed = true;
      target.hinted = true;
      return next;
    }
    case "event": {
      if (action.event.type === "position") {
        return applyPosition(state, action.event);
      }
      if (action.event.type === "checker") {
        return applyChecker(state, action.event);
      }
      if (action.event.type === "capabilities") {
        return { ...state, capabilities: action.event };
      }
      return state;
    }
    default:
      return state;
  }
}
