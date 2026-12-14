import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildLayoutWordBindings,
  buildVerseLayoutBinding,
} from "@/lib/recitation/data/layoutWordBindings";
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
const verseByKey = new Map(verses.map((verse) => [verse.verse_key, verse]));
const reference = JSON.parse(
  fs.readFileSync(REFERENCE_PATH, "utf8"),
) as ReferenceAsset;
const referenceByKey = new Map(
  reference.ayahs.map((ayah) => [`${ayah.s}:${ayah.a}`, ayah.w]),
);

describe("layout word bindings", () => {
  it("covers all 6,236 ayahs and matches the engine word count", () => {
    expect(verses).toHaveLength(6236);

    const mismatches: Array<{
      key: string;
      layout: number;
      reference: number;
    }> = [];

    for (const verse of verses) {
      const binding = buildVerseLayoutBinding(verse);
      const expected = referenceByKey.get(verse.verse_key)?.length ?? 0;
      if (binding.expectedCount !== expected) {
        mismatches.push({
          key: verse.verse_key,
          layout: binding.expectedCount,
          reference: expected,
        });
      }
    }

    expect(mismatches).toEqual([]);
  });

  it("assigns sequential, unique engine indices", () => {
    const seen = new Set<string>();

    for (const verse of verses) {
      const binding = buildVerseLayoutBinding(verse);
      const indices = binding.bindings.flatMap((entry) => entry.expectedIndices);
      expect(indices).toEqual(
        Array.from({ length: binding.expectedCount }, (_, index) => index + 1),
      );

      for (const entry of binding.bindings) {
        for (const index of entry.expectedIndices) {
          const key = `${verse.verse_key}:${index}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    }

    expect(seen.size).toBe(
      reference.ayahs.reduce((sum, ayah) => sum + ayah.w.length, 0),
    );
  });

  it("splits 37:130 into two engine indices on one layout word", () => {
    const binding = buildVerseLayoutBinding(verseByKey.get("37:130")!);
    const split = binding.bindings.find((entry) => entry.layoutIndex === 3);

    expect(split?.expectedIndices).toEqual([3, 4]);
    expect(split?.layoutWordId).toBe(
      verseByKey
        .get("37:130")!
        .words.find((word) => word.position === 3)!.id,
    );
    expect(
      binding.bindings.filter((entry) => entry.expectedIndices.length > 1),
    ).toHaveLength(1);
  });

  it("maps duplicate logical word keys to separate engine words", () => {
    const cases = [
      { verseKey: "2:181", logical: "2:181:3" },
      { verseKey: "8:6", logical: "8:6:4" },
      { verseKey: "13:37", logical: "13:37:8" },
    ] as const;

    for (const testCase of cases) {
      const verse = verseByKey.get(testCase.verseKey)!;
      const duplicateWords = verse.words
        .filter((word) => word.logical_word_key === testCase.logical)
        .sort((a, b) => a.position - b.position);
      expect(duplicateWords).toHaveLength(2);

      const binding = buildVerseLayoutBinding(verse);
      const entries = duplicateWords.map((word) =>
        binding.bindings.find((entry) => entry.layoutWordId === word.id),
      );

      expect(entries[0]?.expectedIndices).toHaveLength(1);
      expect(entries[1]?.expectedIndices).toHaveLength(1);
      expect(entries[0]?.expectedIndices[0]).toBe(
        entries[1]!.expectedIndices[0]! - 1,
      );
    }
  });

  it("keeps 5:52:12 as one layout word and one engine word", () => {
    const binding = buildVerseLayoutBinding(verseByKey.get("5:52")!);
    const word = binding.bindings.find((entry) => entry.layoutIndex === 12);

    expect(word?.expectedIndices).toEqual([12]);
  });

  it("builds a unique page map keyed by layout word id", () => {
    const map = buildLayoutWordBindings(verses);
    expect(map.size).toBe(
      verses.reduce(
        (sum, verse) =>
          sum + verse.words.filter((word) => word.char_type_name !== "end").length,
        0,
      ),
    );
  });
});
