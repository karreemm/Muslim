import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildExpectedAyahs,
  findExpectedAyah,
  normalizeDisplayText,
} from "@/lib/recitation/data/quranWords.adapter";
import type {
  QuranLayoutWord,
  QuranPageLayout,
  QuranVerse,
} from "@/lib/quranLayout/types";

interface ReferenceAyah {
  s: number;
  a: number;
  w: string[];
}

interface ReferenceAsset {
  ayahs: ReferenceAyah[];
}

const PAGES_DIR = path.join(process.cwd(), "public/layout/pages");
const REFERENCE_PATH = path.join(
  process.cwd(),
  "node_modules/@tilawa/core/assets/ref-v3.json",
);

function loadVerses(): QuranVerse[] {
  const byVerse = new Map<string, QuranLayoutWord[]>();

  for (let pageNumber = 1; pageNumber <= 604; pageNumber += 1) {
    const page = JSON.parse(
      fs.readFileSync(path.join(PAGES_DIR, `${pageNumber}.json`), "utf8"),
    ) as QuranPageLayout;

    for (const line of page.lines) {
      for (const word of line.words) {
        if (!byVerse.has(word.verse_key)) byVerse.set(word.verse_key, []);
        byVerse.get(word.verse_key)!.push(word);
      }
    }
  }

  return [...byVerse.entries()].map(([verseKey, words]) => {
    words.sort((a, b) => a.position - b.position);
    return {
      id: words[0]?.id ?? 0,
      verse_key: verseKey,
      words,
    };
  });
}

const verses = loadVerses();
const expected = buildExpectedAyahs(verses);
const reference = JSON.parse(
  fs.readFileSync(REFERENCE_PATH, "utf8"),
) as ReferenceAsset;

const expectedByKey = new Map(
  expected.map((entry) => [`${entry.surah}:${entry.ayah}`, entry]),
);

describe("Quran word adapter", () => {
  it("covers all 6,236 ayahs", () => {
    expect(expected).toHaveLength(6236);
    expect(expectedByKey.size).toBe(6236);
  });

  it("matches Tilawa ref-v3 word counts for every ayah", () => {
    const mismatches: Array<{
      key: string;
      adapter: number;
      reference: number;
    }> = [];

    for (const ayah of reference.ayahs) {
      const key = `${ayah.s}:${ayah.a}`;
      const entry = expectedByKey.get(key);
      if (!entry) {
        mismatches.push({ key, adapter: 0, reference: ayah.w.length });
        continue;
      }
      if (entry.words.length !== ayah.w.length) {
        mismatches.push({
          key,
          adapter: entry.words.length,
          reference: ayah.w.length,
        });
      }
    }

    expect(mismatches).toEqual([]);
  });

  it("uses unique sequential word keys", () => {
    const keys = new Set<string>();
    let total = 0;

    for (const entry of expected) {
      entry.words.forEach((word, index) => {
        expect(word.index).toBe(index + 1);
        expect(word.key).toBe(`${entry.surah}:${entry.ayah}:${word.index}`);
        expect(keys.has(word.key)).toBe(false);
        keys.add(word.key);
        total += 1;
      });
    }

    const referenceTotal = reference.ayahs.reduce(
      (sum, ayah) => sum + ayah.w.length,
      0,
    );
    expect(total).toBe(referenceTotal);
  });

  it("splits 37:130 into Tilawa's four words", () => {
    const ayah = findExpectedAyah(expected, 37, 130);
    expect(ayah?.words.map((word) => word.displayText)).toEqual([
      "سَلَـٰمٌ",
      "عَلَىٰٓ",
      "إِلْ",
      "يَاسِينَ",
    ]);
    expect(ayah?.words.map((word) => word.key)).toEqual([
      "37:130:1",
      "37:130:2",
      "37:130:3",
      "37:130:4",
    ]);
  });

  it("joins the 5:52:12 line-break split", () => {
    const ayah = findExpectedAyah(expected, 5, 52);
    expect(ayah?.words[11]?.displayText).toBe("دَآئِرَةٌۭ ۚ");
    expect(ayah?.words[11]?.rawText).toBe("دَآئِرَ ةٌۭ ۚ");
  });

  it("keeps the 27:26:8 sajdah mark and strips bidi controls", () => {
    const ayah = findExpectedAyah(expected, 27, 26);
    expect(ayah?.words[7]?.displayText).toBe("ٱلْعَظِيمِ ۩");
    expect(ayah?.words[7]?.displayText).not.toContain("\u200f");
  });

  it("keeps waqf marks on 11:13:3 and 2:2:4", () => {
    expect(findExpectedAyah(expected, 11, 13)?.words[2]?.displayText).toBe(
      "افْتَرَاهُ ۖ",
    );
    expect(findExpectedAyah(expected, 2, 2)?.words[3]?.displayText).toBe(
      "رَيْبَ ۛ",
    );
  });

  it("does not leave trailing spaces or bidi controls in display text", () => {
    for (const entry of expected) {
      for (const word of entry.words) {
        expect(word.displayText).toBe(word.displayText.trim());
        expect(word.displayText).not.toMatch(/[\u061C\u200E\u200F]/u);
      }
    }
  });

  it("normalizes a standalone mark without joining it to the word", () => {
    expect(normalizeDisplayText("رَيْبَ ۛ")).toBe("رَيْبَ ۛ");
    expect(normalizeDisplayText("دَآئِرَ ةٌۭ ۚ")).toBe("دَآئِرَةٌۭ ۚ");
  });
});
