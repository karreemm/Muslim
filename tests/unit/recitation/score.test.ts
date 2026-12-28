import { describe, expect, it } from "vitest";
import { createRecitationState } from "@/lib/recitation/engine/tilawaReducer";
import { scoreRecitation } from "@/lib/recitation/matching/score";
import type { WordStatus } from "@/lib/recitation/matching/status";
import type { ExpectedAyah } from "@/lib/recitation/data/quranWords.adapter";

const expected: ExpectedAyah[] = [
  {
    surah: 1,
    ayah: 1,
    words: Array.from({ length: 5 }, (_, index) => ({
      key: `1:1:${index + 1}`,
      surah: 1,
      ayah: 1,
      index: index + 1,
      rawText: `word-${index + 1}`,
      displayText: `word-${index + 1}`,
      layoutWordIds: [index + 1],
    })),
  },
];

function stateWith(
  statuses: WordStatus[],
  options: { extra?: number; hints?: number[] } = {},
) {
  const state = createRecitationState(expected);
  statuses.forEach((status, index) => {
    const key = `1:1:${index + 1}`;
    const word = state.words.get(key);
    if (!word) return;
    word.status = status;
    word.revealed = status === "correct";
    if (options.hints?.includes(index + 1)) word.hinted = true;
  });
  for (let index = 0; index < (options.extra ?? 0); index += 1) {
    state.extras.push({
      id: `extra-${index}`,
      location: { surah: 1, ayah: 1, word: 1 },
      confidence: 0.8,
      at: 0,
    });
  }
  return state;
}

describe("recitation scoring", () => {
  it("returns 100 and no mistakes for a complete correct passage", () => {
    const score = scoreRecitation(
      stateWith(["correct", "correct", "correct", "correct", "correct"]),
    );

    expect(score.score).toBe(100);
    expect(score.correct).toBe(5);
    expect(score.noMistakes).toBe(true);
    expect(score.incomplete).toBe(false);
  });

  it("scores unclear at half weight", () => {
    const score = scoreRecitation(
      stateWith(["correct", "correct", "correct", "wrong", "unclear"]),
    );

    expect(score.score).toBe(70);
    expect(score.wrong).toBe(1);
    expect(score.unclear).toBe(1);
    expect(score.noMistakes).toBe(false);
  });

  it("scores only the attempted portion and reports trailing words", () => {
    const score = scoreRecitation(
      stateWith(["correct", "correct", "wrong", "pending", "pending"]),
    );

    expect(score.attemptedWords).toBe(3);
    expect(score.notAttempted).toBe(2);
    expect(score.score).toBe(66.7);
    expect(score.incomplete).toBe(true);
  });

  it("counts a pending gap inside the attempted range as missed", () => {
    const score = scoreRecitation(
      stateWith(["correct", "pending", "correct", "pending", "pending"]),
    );

    expect(score.correct).toBe(2);
    expect(score.missed).toBe(1);
    expect(score.attemptedWords).toBe(3);
    expect(score.notAttempted).toBe(2);
    expect(score.score).toBe(66.7);
    expect(score.noMistakes).toBe(false);
  });

  it("does not divide by zero", () => {
    const score = scoreRecitation(
      stateWith(["pending", "pending", "pending", "pending", "pending"]),
    );

    expect(score.attemptedWords).toBe(0);
    expect(score.score).toBeNull();
  });

  it("counts hints without changing the word score", () => {
    const score = scoreRecitation(
      stateWith(["correct", "correct", "correct"], { hints: [2] }),
    );

    expect(score.hints).toBe(1);
    expect(score.correct).toBe(3);
    expect(score.score).toBe(100);
  });

  it("counts a confirmed pronunciation error as an incorrect word", () => {
    const state = stateWith([
      "correct",
      "correct",
      "correct",
      "correct",
      "correct",
    ]);
    state.pronunciationNotes.set("note-1", {
      id: "note-1",
      key: "1:1:2",
      errorClass: "ghunna",
      state: "confirmed",
      confidence: 0.82,
      timeMs: 10,
    });
    state.pronunciationNotes.set("note-2", {
      id: "note-2",
      key: "1:1:3",
      errorClass: "madd_natural",
      state: "resolved",
      confidence: 0.8,
      timeMs: 20,
    });

    const score = scoreRecitation(state);

    expect(score.pronunciationNotes).toBe(1);
    expect(score.correct).toBe(4);
    expect(score.wrong).toBe(1);
    expect(score.score).toBe(80);
    expect(score.noMistakes).toBe(false);
  });
});
