// @vitest-environment node

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { QuranTextContent } from "@/components/seo/QuranTextContent";
import quranIndex from "@/data/searchQuran/quran-index.json";

interface QuranIndexEntry {
  key: string;
  uthmani: string;
  surah: number;
  ayah: number;
  juz: number;
}

const entries = quranIndex as QuranIndexEntry[];

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Returns the text of each rendered ayah paragraph without the number badge. */
function renderedAyahs(html: string): string[] {
  return [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) =>
    normalizeWhitespace(match[1].replace(/<[^>]+>/g, " ")),
  );
}

describe("QuranTextContent", () => {
  it("renders every ayah of a surah verbatim from the Quran index", () => {
    const surahNumber = 2;
    const expected = entries
      .filter((entry) => entry.surah === surahNumber)
      .map((entry) => normalizeWhitespace(`${entry.uthmani} ${entry.ayah}`));
    expect(expected).toHaveLength(286);

    const html = renderToStaticMarkup(
      <QuranTextContent locale="ar" surahNumber={surahNumber} />,
    );

    expect(html).toContain('class="sr-only"');
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<summary");
    expect(html).not.toContain("display:none");
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("نص سورة البقرة");
    expect(renderedAyahs(html)).toEqual(expected);
  });

  it("renders every ayah of a juz verbatim from the Quran index", () => {
    const juzNumber = 1;
    const expected = entries
      .filter((entry) => entry.juz === juzNumber)
      .map((entry) => normalizeWhitespace(`${entry.uthmani} ${entry.ayah}`));
    expect(expected).toHaveLength(148);

    const html = renderToStaticMarkup(
      <QuranTextContent locale="ar" juzNumber={juzNumber} />,
    );

    expect(html).toContain("نص الجزء 1");
    expect(renderedAyahs(html)).toEqual(expected);
  });

  it("uses the English heading without changing the Quran text", () => {
    const surahNumber = 114;
    const expected = entries
      .filter((entry) => entry.surah === surahNumber)
      .map((entry) => normalizeWhitespace(`${entry.uthmani} ${entry.ayah}`));

    const html = renderToStaticMarkup(
      <QuranTextContent locale="en" surahNumber={surahNumber} />,
    );

    expect(html).toContain("An-Nas text");
    expect(html).toContain('lang="ar"');
    expect(renderedAyahs(html)).toEqual(expected);
  });
});
