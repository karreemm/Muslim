import type { QuranLayoutWord, QuranVerse } from "@/lib/quranLayout/types";

/**
 * Words as the recitation engine indexes them. Tilawa's `WordRef.word` is
 * 1-based over the words of an ayah, excluding the ayah-end marker.
 */
export interface ExpectedWord {
  /** Stable identity: "surah:ayah:index". */
  key: string;
  surah: number;
  ayah: number;
  /** 1-based; matches Tilawa `WordRef.word`. */
  index: number;
  /** The layout text, unmodified. */
  rawText: string;
  /** Display text with line-break splits joined and bidi controls removed. */
  displayText: string;
}

export interface ExpectedAyah {
  surah: number;
  ayah: number;
  words: ExpectedWord[];
}

/**
 * Tilawa's reference splits these layout words into two words. The layout
 * stores one mushaf word; the engine indexes two. Keep this list tiny and
 * explicit; do not split every internal space (many are line-break splits or
 * waqf marks).
 */
export const SPLIT_LAYOUT_WORDS: Record<
  string,
  Record<number, readonly string[]>
> = {
  "37:130": {
    3: ["إِلْ", "يَاسِينَ"],
  },
};

const MARK_ONLY = /^[\u061C\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u200E\u200F]+$/u;
const BIDI_CONTROLS = /[\u061C\u200E\u200F]/gu;

function parseVerseKey(verseKey: string) {
  const [surah, ayah] = verseKey.split(":").map(Number);
  return { surah, ayah };
}

function wordTokens(text: string) {
  return text.split(/\s+/u).filter(Boolean);
}

function normalizeToken(token: string) {
  return token.replace(BIDI_CONTROLS, "");
}

/**
 * The layout sometimes stores one word split across a mushaf line, e.g.
 * "دَآئِرَ ةٌۭ ۚ". Join the word pieces and keep standalone marks after the
 * word. Bidi controls are removed; the Quranic marks themselves are kept.
 */
export function normalizeDisplayText(text: string): string {
  const words: string[] = [];
  const marks: string[] = [];

  for (const token of wordTokens(text)) {
    const normalized = normalizeToken(token);
    if (!normalized) continue;
    if (MARK_ONLY.test(normalized)) marks.push(normalized);
    else words.push(normalized);
  }

  const joined = words.join("");
  return marks.length > 0 ? `${joined} ${marks.join(" ")}` : joined;
}

function compareVerses(a: QuranVerse, b: QuranVerse) {
  const left = parseVerseKey(a.verse_key);
  const right = parseVerseKey(b.verse_key);
  return left.surah - right.surah || left.ayah - right.ayah;
}

function layoutWords(verse: QuranVerse): QuranLayoutWord[] {
  return verse.words
    .filter((word) => word.char_type_name !== "end")
    .sort((a, b) => a.position - b.position);
}

export function buildExpectedAyahs(verses: QuranVerse[]): ExpectedAyah[] {
  const result: ExpectedAyah[] = [];

  for (const verse of [...verses].sort(compareVerses)) {
    const { surah, ayah } = parseVerseKey(verse.verse_key);
    const expected: ExpectedWord[] = [];
    let index = 0;

    for (const word of layoutWords(verse)) {
      index += 1;
      const split = SPLIT_LAYOUT_WORDS[verse.verse_key]?.[index];

      if (split) {
        for (const part of split) {
          expected.push({
            key: `${verse.verse_key}:${index}`,
            surah,
            ayah,
            index,
            rawText: part,
            displayText: part,
          });
          index += 1;
        }
        continue;
      }

      expected.push({
        key: `${verse.verse_key}:${index}`,
        surah,
        ayah,
        index,
        rawText: word.text_uthmani,
        displayText: normalizeDisplayText(word.text_uthmani),
      });
    }

    result.push({ surah, ayah, words: expected });
  }

  return result;
}

export function findExpectedAyah(
  ayahs: ExpectedAyah[],
  surah: number,
  ayah: number,
): ExpectedAyah | undefined {
  return ayahs.find((entry) => entry.surah === surah && entry.ayah === ayah);
}

export function expectedWordsForAyah(
  ayahs: ExpectedAyah[],
  ayah: number,
): ExpectedWord[] {
  return ayahs.find((entry) => entry.ayah === ayah)?.words ?? [];
}

/** Map a Tilawa WordRef to our expected word, or undefined when unknown. */
export function findExpectedWord(
  ayahs: ExpectedAyah[],
  ref: { ayah: number; word: number },
): ExpectedWord | undefined {
  return expectedWordsForAyah(ayahs, ref.ayah)[ref.word - 1];
}
