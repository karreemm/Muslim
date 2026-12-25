// @vitest-environment node

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assetUrl } from "@/lib/assets";
import {
  QURAN_LAYOUT_BASE,
  QURAN_LAYOUT_INDEX_PATH,
  QURAN_LAYOUT_VERSION,
  quranPagePath,
  quranSurahNamesFontFaceCss,
} from "@/lib/quranLayout/config";

const layoutDir = path.resolve(
  process.cwd(),
  "public",
  QURAN_LAYOUT_BASE.replace(/^\//, ""),
);

type LayoutWord = {
  id: number;
  verse_key: string;
  position: number;
  logical_word_key: string;
  code_v2: string;
  text_uthmani: string;
  char_type_name: string;
  line_number: number;
  page_number: number;
};

type LayoutLine = {
  line_number: number;
  line_type: "ayah" | "basmallah" | "surah_name";
  is_centered: boolean;
  surah_number: number | null;
  words: LayoutWord[];
};

type LayoutPage = {
  version: string;
  page_number: number;
  lines: LayoutLine[];
};

function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

const index = readJson<{
  version: string;
  pageCount: number;
  lineCount: number;
  wordCount: number;
  logicalWordCount: number;
  verseCount: number;
  surahs: Array<{
    number: number;
    startPage: number;
    endPage: number;
    pageLineCounts: number[];
    lineCount: number;
  }>;
  juzs: Array<{
    number: number;
    startPage: number;
    endPage: number;
    pageLineCounts: number[];
    lineCount: number;
  }>;
}>(path.join(layoutDir, "index.json"));

const pages = Array.from({ length: 604 }, (_, indexPosition) =>
  readJson<LayoutPage>(path.join(layoutDir, "pages", `${indexPosition + 1}.json`)),
);

describe("local Quran layout", () => {
  it("contains the complete mushaf", () => {
    expect(index.pageCount).toBe(604);
    expect(index.lineCount).toBe(9046);
    expect(index.wordCount).toBe(83668);
    expect(index.verseCount).toBe(6236);
    expect(index.surahs).toHaveLength(114);
    expect(index.juzs).toHaveLength(30);
  });

  it("versions every layout request with the generated hash", () => {
    expect(QURAN_LAYOUT_INDEX_PATH).toBe(
      assetUrl(`/layout/index.json?v=${QURAN_LAYOUT_VERSION}`),
    );
    expect(quranPagePath(1)).toBe(
      assetUrl(`/layout/pages/1.json?v=${QURAN_LAYOUT_VERSION}`),
    );
    expect(quranPagePath(604)).toBe(
      assetUrl(`/layout/pages/604.json?v=${QURAN_LAYOUT_VERSION}`),
    );
  });

  it("emits a literal surah-name font-face rule without CSS variables", () => {
    const css = quranSurahNamesFontFaceCss();
    expect(css).toContain('font-family: "surahnames"');
    expect(css).toContain(
      `url('/fonts/surah-names/sura_names.woff2?v=1') format('woff2')`,
    );
    expect(css).not.toContain("var(");
  });

  it("stamps the generated content-addressed version", () => {
    expect(index.version).toBe(QURAN_LAYOUT_VERSION);
    expect(pages.every((page) => page.version === QURAN_LAYOUT_VERSION)).toBe(true);
  });

  it("maps every logical word to exactly one consecutive glyph run", () => {
    const seenKeys = new Set<string>();
    const joined: Array<{ verseKey: string; glyphs: string[] }> = [];
    let logicalWordCount = 0;

    for (const page of pages) {
      for (const line of page.lines) {
        let indexPosition = 0;
        while (indexPosition < line.words.length) {
          const words = [line.words[indexPosition]];
          const key = words[0].logical_word_key;
          expect(key).toMatch(/^\d+:\d+:\d+$/);

          let next = indexPosition + 1;
          while (next < line.words.length && line.words[next].logical_word_key === key) {
            words.push(line.words[next]);
            next += 1;
          }

          expect(seenKeys.has(key)).toBe(false);
          seenKeys.add(key);

          if (words.length > 1) {
            joined.push({
              verseKey: words[0].verse_key,
              glyphs: words.map((word) => word.code_v2),
            });
          }

          logicalWordCount += 1;
          indexPosition = next;
        }
      }
    }

    expect(logicalWordCount).toBe(index.logicalWordCount);
    expect(seenKeys.size).toBe(index.logicalWordCount);
    expect(joined).toEqual([
      { verseKey: "2:181", glyphs: ["ﳀ", "ﳁ"] },
      { verseKey: "8:6", glyphs: ["ﲌ", "ﲍ"] },
      { verseKey: "13:37", glyphs: ["ﱿ", "ﲀ"] },
    ]);
  });

  it("stores line progress metadata for every surah and juz", () => {
    let surahLines = 0;
    for (const surah of index.surahs) {
      expect(surah.pageLineCounts).toHaveLength(surah.endPage - surah.startPage + 1);
      const total = surah.pageLineCounts.reduce((sum, count) => sum + count, 0);
      expect(total).toBe(surah.lineCount);
      surahLines += total;
    }
    expect(surahLines).toBe(8820);

    expect(index.surahs.find((surah) => surah.number === 112)).toMatchObject({
      lineCount: 2,
      pageLineCounts: [2],
    });
    expect(index.juzs.find((juz) => juz.number === 30)?.lineCount).toBe(271);

    for (const juz of index.juzs) {
      expect(juz.pageLineCounts).toHaveLength(juz.endPage - juz.startPage + 1);
      expect(juz.pageLineCounts.reduce((sum, count) => sum + count, 0)).toBe(
        juz.lineCount,
      );
    }
  });

  it("uses every word exactly once in order", () => {
    const ids = pages.flatMap((page) =>
      page.lines.flatMap((line) => line.words.map((word) => word.id)),
    );
    expect(ids).toHaveLength(83668);
    expect(ids).toEqual(
      Array.from({ length: 83668 }, (_, indexPosition) => indexPosition + 1),
    );
  });

  it("keeps page 177's line 12 starting with وهم", () => {
    const page177 = pages[176];
    const line11 = page177.lines.find((line) => line.line_number === 11);
    const line12 = page177.lines.find((line) => line.line_number === 12);

    expect(line11?.words.at(-1)?.text_uthmani).toBe("ٱلْمَوْتِ");
    expect(line12?.words[0]).toMatchObject({
      id: 23787,
      verse_key: "8:6",
      position: 11,
      code_v2: "ﲓ",
      text_uthmani: "وَهُمْ",
    });
    expect(line11?.words.some((word) => word.text_uthmani === "وَهُمْ")).toBe(false);
  });

  it("preserves the three split verses exactly", () => {
    const splitVerses: Record<string, string[]> = {
      "2:181": ["بَعْدَ", "مَا"],
      "8:6": ["بَعْدَ", "مَا"],
      "13:37": ["بَعْدَ", "مَا"],
    };

    for (const [verseKey, expected] of Object.entries(splitVerses)) {
      const words = pages
        .flatMap((page) => page.lines.flatMap((line) => line.words))
        .filter((word) => word.verse_key === verseKey)
        .sort((a, b) => a.position - b.position);
      const after = words.find((word) => word.text_uthmani === "بَعْدَ");
      expect(after).toBeDefined();
      const indexPosition = words.indexOf(after!);
      expect(
        words.slice(indexPosition, indexPosition + 2).map((word) => word.text_uthmani),
      ).toEqual(expected);
    }
  });

  it("has headers and basmalas in layout order", () => {
    const lineTypes = pages.flatMap((page) => page.lines.map((line) => line.line_type));
    expect(lineTypes.filter((type) => type === "ayah")).toHaveLength(8820);
    expect(lineTypes.filter((type) => type === "basmallah")).toHaveLength(112);
    expect(lineTypes.filter((type) => type === "surah_name")).toHaveLength(114);

    const page2 = pages[1];
    expect(page2.lines[0]).toMatchObject({
      line_type: "surah_name",
      surah_number: 2,
    });
    expect(page2.lines[1]).toMatchObject({
      line_type: "basmallah",
      surah_number: 2,
    });
  });
});
