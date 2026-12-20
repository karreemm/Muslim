import {
  QURAN_PAGE_RANGES,
  type QuranPageRange,
} from "./pageMetadata.generated";

export type QuranReaderMode = "surah" | "juz" | "khatma";

export interface QuranPageContextOptions {
  mode: QuranReaderMode;
  surahNumber?: number;
  juzNumber?: number;
}

export interface QuranPageContext {
  page: number;
  surahs: number[];
  juzs: number[];
  hizbs: number[];
  /** Global HizbQuarter (Rub') numbers, 1-240. */
  rubs: number[];
}

export const QURAN_PAGE_COUNT = QURAN_PAGE_RANGES.length - 1;

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

function uniqueInOrder(values: number[]): number[] {
  return [...new Set(values)];
}

export function getPageRanges(page: number): readonly QuranPageRange[] {
  return QURAN_PAGE_RANGES[page] ?? [];
}

export function getPageContext(
  page: number,
  options: QuranPageContextOptions,
): QuranPageContext | null {
  const ranges = getPageRanges(page);
  if (ranges.length === 0) return null;

  let selected: readonly QuranPageRange[] = ranges;

  if (options.mode === "surah") {
    if (!options.surahNumber) return null;
    selected = ranges.filter((range) => range[0] === options.surahNumber);
  } else if (options.mode === "juz") {
    if (!options.juzNumber) return null;
    selected = ranges.filter((range) => range[3] === options.juzNumber);
  }

  if (selected.length === 0) return null;

  const surahs = uniqueInOrder(selected.map((range) => range[0]));
  const juzs = uniqueSorted(selected.map((range) => range[3]));
  const rubs = uniqueSorted(selected.map((range) => range[4]));
  const hizbs = uniqueSorted(rubs.map((rub) => Math.ceil(rub / 4)));

  return { page, surahs, juzs, hizbs, rubs };
}

/**
 * Resolves the page or spread currently visible in the reader.
 *
 * The reader lays out sorted pages in rows of two. For khatma that is
 * (1,2), (3,4)...; for surah/juz it is pairs starting at their first page.
 * If the active page is the last unpaired page, only that page is returned.
 */
export function getVisibleReaderPages({
  pageNumbers,
  currentPage,
  twoPage,
}: {
  pageNumbers: number[];
  currentPage: number | null | undefined;
  twoPage: boolean;
}): number[] {
  const sorted = uniqueSorted(pageNumbers.filter(Number.isFinite));
  if (sorted.length === 0) return [];

  const activePage =
    typeof currentPage === "number" && sorted.includes(currentPage)
      ? currentPage
      : sorted[0];

  if (!twoPage || sorted.length <= 1) return [activePage];

  const index = sorted.indexOf(activePage);
  const rowStart = Math.floor(index / 2) * 2;
  return sorted.slice(rowStart, rowStart + 2);
}

export function getRubOrdinal(hizbQuarter: number): 1 | 2 | 3 | 4 {
  const ordinal = ((Math.trunc(hizbQuarter) - 1) % 4 + 4) % 4 + 1;
  return ordinal as 1 | 2 | 3 | 4;
}

export function formatNumberRange(
  values: number[],
  locale: "ar" | "en" | string,
): string {
  const sorted = uniqueSorted(values);
  if (sorted.length === 0) return "";

  const formatter = new Intl.NumberFormat(
    locale === "ar" ? "ar-EG" : "en-US",
    { useGrouping: false },
  );

  if (sorted.length === 1) return formatter.format(sorted[0]);

  const consecutive = sorted.every(
    (value, index) => index === 0 || value === sorted[index - 1] + 1,
  );
  if (consecutive) {
    return `${formatter.format(sorted[0])}–${formatter.format(
      sorted[sorted.length - 1],
    )}`;
  }

  return sorted.map((value) => formatter.format(value)).join(" / ");
}
