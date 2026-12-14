import { beforeEach, describe, expect, it } from "vitest";

import {
  RECITATION_HISTORY_KEY,
  addRecitationHistory,
  clearRecitationHistory,
  deleteRecitationHistoryEntry,
  filterRecitationHistory,
  historyAttemptedWords,
  readRecitationHistory,
  recitationHistoryStats,
  sortRecitationHistory,
  type RecitationHistoryBreakdown,
  type RecitationHistoryEntry,
} from "@/lib/recitation/history";

function breakdown(
  values: Partial<RecitationHistoryBreakdown> = {},
): RecitationHistoryBreakdown {
  return {
    correct: 0,
    unclear: 0,
    wrong: 0,
    missed: 0,
    extra: 0,
    notAttempted: 0,
    hints: 0,
    total: 0,
    ...values,
  };
}

function entry(
  values: Partial<RecitationHistoryEntry> = {},
): RecitationHistoryEntry {
  return {
    v: 1,
    id: `entry-${Math.random().toString(36).slice(2)}`,
    at: "2026-01-01T10:00:00.000Z",
    surah: 1,
    fromAyah: 1,
    toAyah: 7,
    mode: "full",
    score: 100,
    breakdown: breakdown({ correct: 7, total: 7 }),
    incomplete: false,
    mistakes: [],
    ...values,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("recitation history storage", () => {
  it("reads an empty history by default", () => {
    expect(readRecitationHistory()).toEqual([]);
  });

  it("adds newest first and caps the list", () => {
    for (let index = 0; index < 55; index += 1) {
      addRecitationHistory(
        entry({
          id: `id-${index}`,
          at: `2026-01-01T10:00:${String(index).padStart(2, "0")}.000Z`,
        }),
      );
    }

    const history = readRecitationHistory();
    expect(history).toHaveLength(50);
    expect(history[0].id).toBe("id-54");
  });

  it("ignores sessions with no attempted words", () => {
    addRecitationHistory(
      entry({
        score: null,
        breakdown: breakdown({ notAttempted: 7, total: 7 }),
      }),
    );

    expect(readRecitationHistory()).toEqual([]);

    window.localStorage.setItem(
      RECITATION_HISTORY_KEY,
      JSON.stringify([
        entry({
          id: "stale",
          score: null,
          breakdown: breakdown({ notAttempted: 7, total: 7 }),
        }),
      ]),
    );
    expect(readRecitationHistory()).toEqual([]);
  });

  it("drops malformed entries", () => {
    window.localStorage.setItem(
      RECITATION_HISTORY_KEY,
      JSON.stringify([entry({ id: "good" }), { v: 1, id: "broken" }]),
    );

    expect(readRecitationHistory().map((item) => item.id)).toEqual(["good"]);
  });

  it("deletes one entry and clears all", () => {
    addRecitationHistory(entry({ id: "a", at: "2026-01-01T10:00:00.000Z" }));
    addRecitationHistory(entry({ id: "b", at: "2026-01-02T10:00:00.000Z" }));

    expect(deleteRecitationHistoryEntry("a").map((item) => item.id)).toEqual([
      "b",
    ]);

    clearRecitationHistory();
    expect(readRecitationHistory()).toEqual([]);
  });
});

describe("recitation history status filter", () => {
  const entries = [
    entry({ id: "complete-1", incomplete: false }),
    entry({ id: "incomplete-1", incomplete: true }),
    entry({ id: "complete-2", incomplete: false }),
  ];

  it("filters complete, incomplete, or all", () => {
    expect(
      filterRecitationHistory(entries, "all").map((item) => item.id),
    ).toEqual(["complete-1", "incomplete-1", "complete-2"]);
    expect(
      filterRecitationHistory(entries, "complete").map((item) => item.id),
    ).toEqual(["complete-1", "complete-2"]);
    expect(
      filterRecitationHistory(entries, "incomplete").map((item) => item.id),
    ).toEqual(["incomplete-1"]);
  });
});

describe("recitation history sorting", () => {
  const entries = [
    entry({
      id: "short",
      at: "2026-01-01T10:00:00.000Z",
      score: 90,
      fromAyah: 1,
      toAyah: 2,
    }),
    entry({
      id: "long",
      at: "2026-01-02T10:00:00.000Z",
      score: 70,
      fromAyah: 1,
      toAyah: 20,
    }),
    entry({
      id: "best",
      at: "2026-01-03T10:00:00.000Z",
      score: 100,
      fromAyah: 1,
      toAyah: 5,
    }),
  ];

  it("sorts newest first by default", () => {
    expect(
      sortRecitationHistory(entries, "date").map((item) => item.id),
    ).toEqual(["best", "long", "short"]);
  });

  it("sorts by accuracy", () => {
    expect(
      sortRecitationHistory(entries, "accuracy").map((item) => item.id),
    ).toEqual(["best", "short", "long"]);
  });

  it("sorts by passage length", () => {
    expect(
      sortRecitationHistory(entries, "length").map((item) => item.id),
    ).toEqual(["long", "best", "short"]);
  });
});

describe("recitation history stats", () => {
  it("uses a word-weighted average accuracy", () => {
    const entries = [
      entry({
        id: "full",
        surah: 1,
        score: 100,
        breakdown: breakdown({ correct: 9, total: 9 }),
      }),
      entry({
        id: "range",
        surah: 2,
        mode: "range",
        score: 50,
        breakdown: breakdown({ correct: 5, total: 10 }),
      }),
    ];

    const stats = recitationHistoryStats(entries);
    expect(stats.sessions).toBe(2);
    expect(stats.surahs).toBe(2);
    expect(stats.attemptedWords).toBe(19);
    expect(stats.averageAccuracy).toBe(73.7);
    expect(stats.fullSurahs).toBe(1);
    expect(stats.ranges).toBe(1);
  });

  it("counts mistakes and only attempted words", () => {
    const sample = entry({
      score: 80,
      breakdown: breakdown({
        correct: 7,
        wrong: 1,
        missed: 1,
        extra: 1,
        notAttempted: 2,
        total: 12,
      }),
    });

    expect(historyAttemptedWords(sample)).toBe(10);
    const stats = recitationHistoryStats([sample]);
    expect(stats.totalMistakes).toBe(3);
    expect(stats.averageAccuracy).toBe(65);
  });
});
