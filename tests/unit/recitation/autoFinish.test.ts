import { describe, expect, it } from "vitest";
import type { ExpectedAyah } from "@/lib/recitation/data/quranWords.adapter";
import { isFinalWordComplete } from "@/lib/recitation/autoFinish";
import {
  createRecitationState,
  recitationReducer,
} from "@/lib/recitation/engine/tilawaReducer";

const expected: ExpectedAyah[] = [
  {
    surah: 1,
    ayah: 1,
    words: Array.from({ length: 3 }, (_, index) => ({
      key: `1:1:${index + 1}`,
      surah: 1,
      ayah: 1,
      index: index + 1,
      rawText: `word-${index + 1}`,
      displayText: `word-${index + 1}`,
    })),
  },
];

describe("isFinalWordComplete", () => {
  it("is false before the final word is reached or correct", () => {
    let state = createRecitationState(expected);
    expect(isFinalWordComplete(state)).toBe(false);

    state = recitationReducer(state, {
      type: "event",
      event: {
        type: "position",
        v: 1,
        timeMs: 0,
        referenceVersion: "ref-v3",
        expected: { surah: 1, ayah: 1, word: 3 },
        observed: [
          {
            word: { surah: 1, ayah: 1, word: 2 },
            span: {
              start: { surah: 1, ayah: 1, word: 1 },
              end: { surah: 1, ayah: 1, word: 2 },
            },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
        state: "locked",
      },
    });
    expect(isFinalWordComplete(state)).toBe(false);
  });

  it("becomes true when the last word of the selected passage is correct", () => {
    const state = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: {
        type: "position",
        v: 1,
        timeMs: 0,
        referenceVersion: "ref-v3",
        expected: null,
        observed: [
          {
            word: { surah: 1, ayah: 1, word: 3 },
            span: {
              start: { surah: 1, ayah: 1, word: 1 },
              end: { surah: 1, ayah: 1, word: 3 },
            },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
        state: "locked",
      },
    });

    expect(isFinalWordComplete(state)).toBe(true);
  });

  it("is false when the final word has a confirmed pronunciation error", () => {
    let state = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: {
        type: "position",
        v: 1,
        timeMs: 0,
        referenceVersion: "ref-v3",
        expected: null,
        observed: [
          {
            word: { surah: 1, ayah: 1, word: 3 },
            span: {
              start: { surah: 1, ayah: 1, word: 1 },
              end: { surah: 1, ayah: 1, word: 3 },
            },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
        state: "locked",
      },
    });
    expect(isFinalWordComplete(state)).toBe(true);

    state = recitationReducer(state, {
      type: "event",
      event: {
        type: "checker",
        v: 1,
        id: "pron-last",
        timeMs: 1,
        state: "confirmed",
        errorClass: "ghunna",
        location: { surah: 1, ayah: 1, word: 3 },
        confidence: 0.9,
      },
    });

    expect(isFinalWordComplete(state)).toBe(false);
  });

  it("becomes false again if the final word is marked wrong", () => {
    let state = recitationReducer(createRecitationState(expected), {
      type: "event",
      event: {
        type: "position",
        v: 1,
        timeMs: 0,
        referenceVersion: "ref-v3",
        expected: null,
        observed: [
          {
            word: { surah: 1, ayah: 1, word: 3 },
            span: {
              start: { surah: 1, ayah: 1, word: 3 },
              end: { surah: 1, ayah: 1, word: 3 },
            },
            confidence: 0.9,
            cost: 0,
            per: 0,
          },
        ],
        state: "locked",
      },
    });
    expect(isFinalWordComplete(state)).toBe(true);

    state = recitationReducer(state, {
      type: "event",
      event: {
        type: "checker",
        v: 1,
        id: "wrong-last",
        timeMs: 1,
        state: "confirmed",
        errorClass: "wrong_word",
        location: { surah: 1, ayah: 1, word: 3 },
        confidence: 0.9,
      },
    });

    expect(isFinalWordComplete(state)).toBe(false);
  });
});
