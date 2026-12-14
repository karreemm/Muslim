import type { QuranVerse } from "@/lib/quranLayout/types";
import { SPLIT_LAYOUT_WORDS } from "./quranWords.adapter";

/**
 * Binds a mushaf layout word to the word index Tilawa uses.
 *
 * Layout words are sorted by `position`; the ayah-end marker is excluded. The
 * ordinal is the engine index. This is deliberately not keyed by
 * `logical_word_key`: 2:181, 8:6, and 13:37 have two layout entries with the
 * same logical key but two distinct engine words.
 */
export interface LayoutWordBinding {
  /** Stable layout row id (`QuranLayoutWord.id`). */
  layoutWordId: number;
  verseKey: string;
  /** 1-based ordinal among the ayah's non-end layout words. */
  layoutIndex: number;
  /** 1-based engine word indices; usually one, two for 37:130. */
  expectedIndices: number[];
}

export interface VerseLayoutBinding {
  verseKey: string;
  bindings: LayoutWordBinding[];
  /** Number of engine words in the ayah. */
  expectedCount: number;
}

function layoutWords(verse: QuranVerse) {
  return verse.words
    .filter((word) => word.char_type_name !== "end")
    .sort((a, b) => a.position - b.position);
}

export function buildVerseLayoutBinding(verse: QuranVerse): VerseLayoutBinding {
  const words = layoutWords(verse);
  const bindings: LayoutWordBinding[] = [];
  let engineIndex = 0;

  for (const word of words) {
    engineIndex += 1;
    const layoutIndex = engineIndex;
    const split = SPLIT_LAYOUT_WORDS[verse.verse_key]?.[layoutIndex];

    if (split && split.length > 1) {
      const expectedIndices = split.map((_, index) => layoutIndex + index);
      bindings.push({
        layoutWordId: word.id,
        verseKey: verse.verse_key,
        layoutIndex,
        expectedIndices,
      });
      engineIndex += split.length - 1;
      continue;
    }

    bindings.push({
      layoutWordId: word.id,
      verseKey: verse.verse_key,
      layoutIndex,
      expectedIndices: [engineIndex],
    });
  }

  return {
    verseKey: verse.verse_key,
    bindings,
    expectedCount: engineIndex,
  };
}

export function buildLayoutWordBindings(
  verses: QuranVerse[],
): Map<number, LayoutWordBinding> {
  const result = new Map<number, LayoutWordBinding>();

  for (const verse of verses) {
    for (const binding of buildVerseLayoutBinding(verse).bindings) {
      result.set(binding.layoutWordId, binding);
    }
  }

  return result;
}
