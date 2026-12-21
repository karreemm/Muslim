import { toArabicNumber } from "@/utils/helpers";
import type {
  Khatma,
  KhatmaAnchor,
  KhatmaPagesPerView,
} from "@/types/khatma";
import { compareAyahPositions } from "@/lib/wird/wird";

export const QURAN_TOTAL_PAGES = 604;

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * The first page of the row that contains `page`. The khatma always starts at
 * page 1, so rows are (1,2), (3,4), ... and the row start is the odd page.
 */
export function rowStartPage(
  page: number,
  pagesPerView: KhatmaPagesPerView,
): number {
  if (pagesPerView === 1) return page;
  return page % 2 === 1 ? page : page - 1;
}

/**
 * Advance the khatma to the furthest page reached while reading. The position
 * is monotonic: scrolling back never moves it, and a saved ayah anchor is
 * cleared once reading moves beyond its page/row.
 */
export function advanceKhatmaPage(
  khatma: Khatma,
  activePage: number,
  percent: number,
  pagesPerView: KhatmaPagesPerView,
  now: number = Date.now(),
): Khatma {
  const nextPage = rowStartPage(activePage, pagesPerView);
  const nextPercent = clampPercent(percent);

  if (nextPage > khatma.page) {
    return {
      ...khatma,
      page: nextPage,
      percent: Math.max(khatma.percent, nextPercent),
      updatedAt: now,
    };
  }

  if (nextPercent > khatma.percent) {
    return {
      ...khatma,
      percent: nextPercent,
      updatedAt: now,
    };
  }

  return khatma;
}

/**
 * Save an exact ayah as the resume anchor.
 *
 * - Ayah on the same page/row: use it.
 * - Ayah on a later page/row: use it and advance the page.
 * - Ayah on an earlier page/row: ignore it.
 */
export function saveKhatmaAyah(
  khatma: Khatma,
  anchor: KhatmaAnchor,
  percent: number,
  pagesPerView: KhatmaPagesPerView,
  now: number = Date.now(),
): Khatma {
  const anchorPage = rowStartPage(anchor.page, pagesPerView);
  if (anchorPage < khatma.page) return khatma;
  if (khatma.anchor && compareAyahPositions(khatma.anchor, anchor) > 0) {
    return khatma;
  }

  const nextPercent = Math.max(khatma.percent, clampPercent(percent));
  const sameAnchor =
    khatma.anchor?.surahNumber === anchor.surahNumber &&
    khatma.anchor.ayahNumber === anchor.ayahNumber &&
    khatma.anchor?.page === anchor.page;

  if (
    sameAnchor &&
    khatma.page === Math.max(khatma.page, anchorPage) &&
    khatma.percent === nextPercent
  ) {
    return khatma;
  }

  return {
    ...khatma,
    page: Math.max(khatma.page, anchorPage),
    anchor,
    percent: nextPercent,
    updatedAt: now,
  };
}

export function defaultKhatmaNames(ordinal: number): {
  nameAr: string;
  nameEn: string;
} {
  return {
    nameAr: `ختمة ${toArabicNumber(ordinal)}`,
    nameEn: `Khatma ${ordinal}`,
  };
}
