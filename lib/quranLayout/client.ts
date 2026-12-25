"use client";

import { localAssetUrl } from "@/lib/assets";
import {
  QURAN_LAYOUT_INDEX_PATH,
  quranPagePath,
} from "@/lib/quranLayout/config";
import type {
  FilteredQuranPage,
  JuzVerseRange,
  QuranLayoutIndex,
  QuranLayoutLine,
  QuranPageFilter,
  QuranPageLayout,
  QuranVerse,
  QuranWord,
} from "@/lib/quranLayout/types";

let indexPromise: Promise<QuranLayoutIndex> | null = null;
const pagePromises = new Map<number, Promise<QuranPageLayout>>();
const surahPromises = new Map<number, Promise<QuranVerse[]>>();
const rangePromises = new Map<string, Promise<QuranVerse[]>>();
const juzPromises = new Map<number, Promise<QuranVerse[]>>();
const versePromises = new Map<string, Promise<QuranVerse>>();

function normalizeGlyphs(value: string) {
  return value.replace(/\s+/g, "");
}

async function fetchLayoutJson<T>(url: string): Promise<T> {
  const request = async (candidate: string): Promise<T> => {
    const response = await fetch(candidate, { cache: "force-cache" });
    if (!response.ok) {
      throw new Error(
        `Failed to load ${candidate}: ${response.status} ${response.statusText}`,
      );
    }
    return (await response.json()) as T;
  };

  try {
    return await request(url);
  } catch (error) {
    const localFallback = localAssetUrl(url);
    if (localFallback === url) throw error;
    return request(localFallback);
  }
}

export function loadQuranLayoutIndex() {
  if (!indexPromise) {
    indexPromise = fetchLayoutJson<QuranLayoutIndex>(QURAN_LAYOUT_INDEX_PATH).catch(
      (error) => {
        indexPromise = null;
        throw error;
      },
    );
  }
  return indexPromise;
}

export function loadQuranPage(pageNumber: number) {
  const existing = pagePromises.get(pageNumber);
  if (existing) return existing;

  const promise = fetchLayoutJson<QuranPageLayout>(
    quranPagePath(pageNumber),
  ).catch((error) => {
    pagePromises.delete(pageNumber);
    throw error;
  });
  pagePromises.set(pageNumber, promise);
  return promise;
}

export function prefetchQuranPage(pageNumber: number | undefined) {
  if (!pageNumber) return;
  void loadQuranPage(pageNumber).catch(() => {});
}

function pageRange(startPage: number, endPage: number) {
  const pages: number[] = [];
  for (let page = startPage; page <= endPage; page += 1) {
    pages.push(page);
  }
  return pages;
}

function parseVerseKey(verseKey: string) {
  const [surah, ayah] = verseKey.split(":").map(Number);
  return { surah, ayah };
}

function sortVerses(verses: QuranVerse[]) {
  verses.sort((a, b) => {
    const aKey = parseVerseKey(a.verse_key);
    const bKey = parseVerseKey(b.verse_key);
    return aKey.surah - bKey.surah || aKey.ayah - bKey.ayah;
  });
  for (const verse of verses) {
    verse.words.sort((a, b) => a.position - b.position);
  }
  return verses;
}

function buildVerses(words: QuranWord[]) {
  const byVerse = new Map<string, QuranWord[]>();
  for (const word of words) {
    if (!byVerse.has(word.verse_key)) byVerse.set(word.verse_key, []);
    byVerse.get(word.verse_key)!.push(word);
  }

  const verses: QuranVerse[] = [];
  for (const [verseKey, verseWords] of byVerse) {
    verseWords.sort((a, b) => a.position - b.position);
    verses.push({
      id: verseWords[0]?.id ?? 0,
      verse_key: verseKey,
      words: verseWords,
    });
  }
  return sortVerses(verses);
}

function wordsFromPage(page: QuranPageLayout) {
  return page.lines.flatMap((line) => line.words);
}

export async function getSurahVerses(surahNumber: number) {
  const existing = surahPromises.get(surahNumber);
  if (existing) return existing;

  const promise = (async () => {
    const index = await loadQuranLayoutIndex();
    const surah = index.surahs.find((entry) => entry.number === surahNumber);
    if (!surah) throw new Error(`Surah ${surahNumber} is not in the layout index`);

    const pages = await Promise.all(
      pageRange(surah.startPage, surah.endPage).map(loadQuranPage),
    );
    const words = pages
      .flatMap(wordsFromPage)
      .filter((word) => parseVerseKey(word.verse_key).surah === surahNumber);
    return buildVerses(words);
  })().catch((error) => {
    surahPromises.delete(surahNumber);
    throw error;
  });

  surahPromises.set(surahNumber, promise);
  return promise;
}

export async function getAyahRangePages(
  surahNumber: number,
  fromAyah: number,
  toAyah: number,
) {
  const index = await loadQuranLayoutIndex();
  const pages = new Set<number>();

  for (let ayah = fromAyah; ayah <= toAyah; ayah += 1) {
    const pageNumbers = index.verseToPages[`${surahNumber}:${ayah}`];
    if (!pageNumbers || pageNumbers.length === 0) {
      throw new Error(`Verse ${surahNumber}:${ayah} is not in the layout index`);
    }
    for (const pageNumber of pageNumbers) pages.add(pageNumber);
  }

  return [...pages].sort((a, b) => a - b);
}

export async function getVersesForAyahRange(
  surahNumber: number,
  fromAyah: number,
  toAyah: number,
) {
  const key = `${surahNumber}:${fromAyah}:${toAyah}`;
  const existing = rangePromises.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const pages = await getAyahRangePages(surahNumber, fromAyah, toAyah);
    const layouts = await Promise.all(pages.map(loadQuranPage));
    const words = layouts
      .flatMap(wordsFromPage)
      .filter((word) => {
        const { surah, ayah } = parseVerseKey(word.verse_key);
        return (
          surah === surahNumber && ayah >= fromAyah && ayah <= toAyah
        );
      });
    return buildVerses(words);
  })().catch((error) => {
    rangePromises.delete(key);
    throw error;
  });

  rangePromises.set(key, promise);
  return promise;
}

function isWordInJuz(word: QuranWord, ranges: JuzVerseRange[]) {
  const { surah, ayah } = parseVerseKey(word.verse_key);
  return ranges.some(
    (range) =>
      range.surah === surah && ayah >= range.startAyah && ayah <= range.endAyah,
  );
}

export async function getJuzVerses(juzNumber: number) {
  const existing = juzPromises.get(juzNumber);
  if (existing) return existing;

  const promise = (async () => {
    const index = await loadQuranLayoutIndex();
    const juz = index.juzs.find((entry) => entry.number === juzNumber);
    if (!juz) throw new Error(`Juz ${juzNumber} is not in the layout index`);

    const pages = await Promise.all(
      pageRange(juz.startPage, juz.endPage).map(loadQuranPage),
    );
    const words = pages
      .flatMap(wordsFromPage)
      .filter((word) => isWordInJuz(word, juz.verseRanges));
    return buildVerses(words);
  })().catch((error) => {
    juzPromises.delete(juzNumber);
    throw error;
  });

  juzPromises.set(juzNumber, promise);
  return promise;
}

export async function getPageVerses(pageNumber: number) {
  const page = await loadQuranPage(pageNumber);
  return buildVerses(wordsFromPage(page));
}

export async function getVerseByKey(verseKey: string) {
  const existing = versePromises.get(verseKey);
  if (existing) return existing;

  const promise = (async () => {
    const index = await loadQuranLayoutIndex();
    const pages = index.verseToPages[verseKey];
    if (!pages || pages.length === 0) {
      throw new Error(`Verse ${verseKey} is not in the layout index`);
    }

    const pageLayouts = await Promise.all(pages.map(loadQuranPage));
    const words = pageLayouts
      .flatMap(wordsFromPage)
      .filter((word) => word.verse_key === verseKey);
    if (words.length === 0) {
      throw new Error(`Verse ${verseKey} has no words in the layout`);
    }
    return buildVerses(words)[0];
  })().catch((error) => {
    versePromises.delete(verseKey);
    throw error;
  });

  versePromises.set(verseKey, promise);
  return promise;
}

export function buildWordKeysFilter(verses: QuranVerse[]): QuranPageFilter {
  const wordIds = new Set<number>();
  const versePositions = new Set<string>();
  const codeV2 = new Set<string>();
  const surahNumbers = new Set<number>();

  for (const verse of verses) {
    surahNumbers.add(parseVerseKey(verse.verse_key).surah);
    for (const word of verse.words) {
      wordIds.add(word.id);
      versePositions.add(`${word.verse_key}:${word.position}`);
      if (word.code_v2) {
        codeV2.add(word.code_v2);
        codeV2.add(normalizeGlyphs(word.code_v2));
      }
    }
  }

  return { kind: "wordKeys", wordIds, versePositions, codeV2, surahNumbers };
}

function lineBelongsToSurahs(
  lineSurahNumber: number | null,
  allowedSurahs: Set<number>,
) {
  return lineSurahNumber !== null && allowedSurahs.has(lineSurahNumber);
}

function wordMatchesFilter(word: QuranWord, filter: QuranPageFilter) {
  if (filter.kind === "all") return true;
  if (filter.kind === "surah") {
    return parseVerseKey(word.verse_key).surah === filter.surahNumber;
  }
  if (filter.kind === "juz") {
    return isWordInJuz(word, filter.verseRanges);
  }

  return (
    filter.wordIds.has(word.id) ||
    filter.versePositions.has(`${word.verse_key}:${word.position}`) ||
    filter.codeV2.has(word.code_v2) ||
    filter.codeV2.has(normalizeGlyphs(word.code_v2))
  );
}

export function filterQuranPage(
  page: QuranPageLayout,
  filter: QuranPageFilter,
): FilteredQuranPage {
  const allowedSurahs = new Set<number>();
  if (filter.kind === "surah") {
    allowedSurahs.add(filter.surahNumber);
  } else if (filter.kind === "juz") {
    for (const range of filter.verseRanges) allowedSurahs.add(range.surah);
  } else if (filter.kind === "wordKeys") {
    for (const surahNumber of filter.surahNumbers) allowedSurahs.add(surahNumber);
  } else {
    for (const line of page.lines) {
      if (line.surah_number !== null) allowedSurahs.add(line.surah_number);
      for (const word of line.words) {
        allowedSurahs.add(parseVerseKey(word.verse_key).surah);
      }
    }
  }

  const lines: QuranLayoutLine[] = [];
  for (const line of page.lines) {
    if (line.line_type !== "ayah") {
      if (
        filter.kind === "all" ||
        lineBelongsToSurahs(line.surah_number, allowedSurahs)
      ) {
        lines.push(line);
      }
      continue;
    }

    const words = line.words.filter((word) => wordMatchesFilter(word, filter));
    if (words.length === 0) continue;
    lines.push({ ...line, words, is_partial: words.length < line.words.length });
  }

  const words = lines.flatMap((line) => line.words);
  return {
    page,
    lines,
    lineOrder: lines.map((line) => line.line_number),
    verses: buildVerses(words),
    allowedSurahs,
  };
}

export function clearQuranLayoutCache() {
  indexPromise = null;
  pagePromises.clear();
  surahPromises.clear();
  rangePromises.clear();
  juzPromises.clear();
  versePromises.clear();
}
