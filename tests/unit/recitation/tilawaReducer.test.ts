import { describe, expect, it } from "vitest";
import type {
  CheckerEvent,
  PositionEvent,
  TrackerState,
  WordRef,
} from "@tilawa/core";
import {
  createRecitationState,
  recitationReducer,
  type RecitationState,
} from "@/lib/recitation/engine/tilawaReducer";
import type { ExpectedAyah } from "@/lib/recitation/data/quranWords.adapter";
import { confirmedPronunciationNotes } from "@/lib/recitation/matching/pronunciation";

const words = Array.from({ length: 5 }, (_, index) => {
  const number = index + 1;
  return {
    key: `1:1:${number}`,
    surah: 1,
    ayah: 1,
    index: number,
    rawText: `word-${number}`,
    displayText: `word-${number}`,
    layoutWordIds: [number],
  };
});

const expected: ExpectedAyah[] = [{ surah: 1, ayah: 1, words }];

function ref(word: number): WordRef {
  return { surah: 1, ayah: 1, word };
}

function position(
  start: number,
  end: number,
  state: TrackerState = "locked",
  extra: Partial<PositionEvent> = {},
): PositionEvent {
  return {
    type: "position",
    v: 1,
    timeMs: 0,
    referenceVersion: "ref-v3",
    expected: end < 5 ? ref(end + 1) : null,
    observed: [
      {
        word: ref(end),
        span: { start: ref(start), end: ref(end) },
        confidence: 0.9,
        cost: 0,
        per: 0,
      },
    ],
    state,
    ...extra,
  };
}

function checker(
  word: number,
  state: CheckerEvent["state"],
  errorClass: CheckerEvent["errorClass"],
  extra: Partial<CheckerEvent> = {},
): CheckerEvent {
  return {
    type: "checker",
    v: 1,
    id: `check-${word}-${state}-${errorClass}`,
    timeMs: 0,
    state,
    errorClass,
    location: ref(word),
    confidence: 0.8,
    ...extra,
  };
}

function apply(state: RecitationState, events: Parameters<typeof recitationReducer>[1][]) {
  return events.reduce(recitationReducer, state);
}

describe("recitation reducer", () => {
  it("reveals the observed span and moves the last-word highlight", () => {
    let state = createRecitationState(expected);
    state = recitationReducer(state, { type: "event", event: position(1, 2) });

    expect(state.words.get("1:1:1")?.status).toBe("correct");
    expect(state.words.get("1:1:2")?.status).toBe("correct");
    expect(state.words.get("1:1:2")?.lastRecited).toBe(true);
    expect(state.words.get("1:1:3")?.status).toBe("pending");

    state = recitationReducer(state, { type: "event", event: position(3, 3) });
    expect(state.words.get("1:1:2")?.lastRecited).toBe(false);
    expect(state.words.get("1:1:3")?.lastRecited).toBe(true);
  });

  it("does not reveal while acquiring, ambiguous, held, or lost", () => {
    for (const stateName of ["acquiring", "ambiguous", "lost"] as const) {
      const state = recitationReducer(createRecitationState(expected), {
        type: "event",
        event: position(1, 1, stateName),
      });
      expect(state.words.get("1:1:1")?.status).toBe("pending");
    }

    const held = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: position(1, 1, "locked", { hold: "start" }),
    });
    expect(held.words.get("1:1:1")?.status).toBe("pending");
  });

  it("hides a confirmed wrong word and moves the highlight back", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 3) },
      { type: "event", event: checker(3, "confirmed", "wrong_word") },
    ]);

    expect(state.words.get("1:1:3")?.status).toBe("wrong");
    expect(state.words.get("1:1:3")?.revealed).toBe(false);
    expect(state.words.get("1:1:2")?.lastRecited).toBe(true);
  });

  it("keeps a confirmed missed word from becoming correct", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: checker(2, "confirmed", "omitted_word") },
      { type: "event", event: position(1, 2) },
    ]);

    expect(state.words.get("1:1:2")?.status).toBe("missed");
    expect(state.words.get("1:1:2")?.revealed).toBe(false);
  });

  it("turns a due omission into unclear and does not overwrite it", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "event", event: checker(2, "suspected", "omitted_word", { due: true }) },
      { type: "event", event: position(1, 2) },
    ]);

    expect(state.words.get("1:1:2")?.status).toBe("unclear");
    expect(state.words.get("1:1:1")?.lastRecited).toBe(true);

    state = recitationReducer(state, {
      type: "event",
      event: checker(2, "resolved", "omitted_word"),
    });
    expect(state.words.get("1:1:2")?.status).toBe("correct");
  });

  it("keeps a due omission unclear when the checker ends uncertain", () => {
    const state = apply(createRecitationState(expected), [
      { type: "event", event: position(1, 1) },
      { type: "event", event: checker(2, "suspected", "omitted_word", { due: true }) },
      { type: "event", event: position(1, 2) },
      { type: "event", event: checker(2, "uncertain", "omitted_word") },
    ]);

    expect(state.words.get("1:1:2")?.status).toBe("unclear");
    expect(state.words.get("1:1:2")?.revealed).toBe(false);
  });

  it("marks an observed word correct when an uncertain event resolves it", () => {
    const state = apply(createRecitationState(expected), [
      { type: "event", event: position(1, 1) },
      { type: "event", event: checker(1, "uncertain", "wrong_word") },
    ]);

    expect(state.words.get("1:1:1")?.status).toBe("correct");
    expect(state.words.get("1:1:1")?.revealed).toBe(true);
  });

  it("marks a never-observed uncertain word unclear", () => {
    const state = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: checker(2, "uncertain", "wrong_word"),
    });

    expect(state.words.get("1:1:2")?.status).toBe("unclear");
    expect(state.words.get("1:1:2")?.revealed).toBe(false);
  });

  it("hides withdrawn words and restores the previous highlight", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 3) },
      {
        type: "event",
        event: position(1, 2, "locked", { withdrawn: [ref(3)] }),
      },
    ]);

    expect(state.words.get("1:1:3")?.status).toBe("pending");
    expect(state.words.get("1:1:2")?.lastRecited).toBe(true);
  });

  it("adds extras without creating a word slot", () => {
    const state = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: checker(2, "confirmed", "added_word"),
    });

    expect(state.extras).toHaveLength(1);
    expect(state.extras[0].location).toEqual(ref(2));
    expect(state.words.get("1:1:2")?.status).toBe("pending");
  });

  it("marks the unrevealed words of a skipped passage as missed", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "event", event: position(4, 4) },
      { type: "event", event: checker(2, "confirmed", "skipped_passage") },
    ]);

    expect(state.words.get("1:1:2")?.status).toBe("missed");
    expect(state.words.get("1:1:2")?.revealed).toBe(false);
    expect(state.words.get("1:1:3")?.status).toBe("missed");
    expect(state.words.get("1:1:4")?.status).toBe("correct");
  });

  it("marks a gap between locked spans as missed", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "event", event: position(4, 4) },
    ]);

    expect(state.words.get("1:1:2")?.status).toBe("missed");
    expect(state.words.get("1:1:3")?.status).toBe("missed");
    expect(state.words.get("1:1:4")?.status).toBe("correct");
  });

  it("lets a later span correct a provisional gap", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "event", event: position(4, 4) },
    ]);
    expect(state.words.get("1:1:2")?.status).toBe("missed");

    state = recitationReducer(state, {
      type: "event",
      event: position(2, 4),
    });

    expect(state.words.get("1:1:2")?.status).toBe("correct");
    expect(state.words.get("1:1:3")?.status).toBe("correct");
  });

  it("finalizes pending gaps as missed but leaves trailing words unread", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "event", event: position(4, 4) },
    ]);
    // Simulate a gap that was observed but not classified yet.
    const gap = state.words.get("1:1:2")!;
    gap.status = "pending";
    state.observed.add("1:1:2");

    state = recitationReducer(state, { type: "finalize" });

    expect(state.words.get("1:1:2")?.status).toBe("missed");
    expect(state.words.get("1:1:5")?.status).toBe("pending");
    expect(state.ended).toBe(true);
  });

  it("reveals a hint without making the word correct or moving the highlight", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 1) },
      { type: "reveal", key: "1:1:3" },
    ]);

    expect(state.words.get("1:1:3")?.revealed).toBe(true);
    expect(state.words.get("1:1:3")?.hinted).toBe(true);
    expect(state.words.get("1:1:3")?.status).toBe("pending");
    expect(state.words.get("1:1:1")?.lastRecited).toBe(true);
  });

  it("stores a confirmed pronunciation note without changing word status", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 2) },
      {
        type: "event",
        event: checker(2, "suspected", "short_vowel", { id: "pron-1" }),
      },
      {
        type: "event",
        event: checker(2, "confirmed", "short_vowel", {
          id: "pron-1",
          expected: "a",
          observed: "u",
          confidence: 0.91,
        }),
      },
    ]);

    const word = state.words.get("1:1:2");
    expect(word?.status).toBe("correct");
    expect(word?.revealed).toBe(true);
    expect(word?.errorClass).toBeUndefined();

    const notes = confirmedPronunciationNotes(state.pronunciationNotes);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      id: "pron-1",
      key: "1:1:2",
      errorClass: "short_vowel",
      state: "confirmed",
      expected: "a",
      observed: "u",
      confidence: 0.91,
    });
  });

  it("hides suspected, resolved, and uncertain pronunciation notes", () => {
    let state = apply(createRecitationState(expected), [
      { type: "event", event: position(1, 1) },
      {
        type: "event",
        event: checker(1, "suspected", "ghunna", { id: "pron-2" }),
      },
    ]);
    expect(confirmedPronunciationNotes(state.pronunciationNotes)).toEqual([]);

    state = apply(state, [
      {
        type: "event",
        event: checker(1, "confirmed", "ghunna", { id: "pron-2" }),
      },
      {
        type: "event",
        event: checker(1, "resolved", "ghunna", { id: "pron-2" }),
      },
      {
        type: "event",
        event: checker(1, "confirmed", "qalqalah", { id: "pron-3" }),
      },
      {
        type: "event",
        event: checker(1, "uncertain", "qalqalah", { id: "pron-3" }),
      },
    ]);

    expect(confirmedPronunciationNotes(state.pronunciationNotes)).toEqual([]);
    expect(state.pronunciationNotes.get("pron-2")?.state).toBe("resolved");
    expect(state.pronunciationNotes.get("pron-3")?.state).toBe("uncertain");
  });

  it("keeps madd measurements and combines with a memorization mistake", () => {
    let state = createRecitationState(expected);
    state = apply(state, [
      { type: "event", event: position(1, 3) },
      {
        type: "event",
        event: checker(3, "confirmed", "madd_natural", {
          id: "madd-1",
          madd: {
            held: 1.5,
            expected: { min: 4, max: 5 },
            direction: "short",
            rule: "muttasil",
          },
        }),
      },
      {
        type: "event",
        event: checker(3, "confirmed", "wrong_word", { id: "wrong-1" }),
      },
    ]);

    expect(state.words.get("1:1:3")?.status).toBe("wrong");
    expect(state.words.get("1:1:3")?.revealed).toBe(false);
    const notes = confirmedPronunciationNotes(state.pronunciationNotes);
    expect(notes).toHaveLength(1);
    expect(notes[0].madd).toEqual({
      held: 1.5,
      expected: { min: 4, max: 5 },
      direction: "short",
      rule: "muttasil",
    });
  });
});
