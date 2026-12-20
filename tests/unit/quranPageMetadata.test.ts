import { describe, expect, it } from "vitest";

import {
  QURAN_PAGE_COUNT,
  formatNumberRange,
  getPageContext,
  getRubOrdinal,
  getVisibleReaderPages,
} from "@/lib/quranLayout/pageMetadata";

describe("Quran page metadata", () => {
  it("covers all 604 mushaf pages", () => {
    expect(QURAN_PAGE_COUNT).toBe(604);
    expect(getPageContext(1, { mode: "khatma" })).toEqual({
      page: 1,
      surahs: [1],
      juzs: [1],
      hizbs: [1],
      rubs: [1],
    });
  });

  it("reports ranges when a page crosses boundaries", () => {
    expect(getPageContext(5, { mode: "surah", surahNumber: 2 })).toEqual({
      page: 5,
      surahs: [2],
      juzs: [1],
      hizbs: [1],
      rubs: [1, 2],
    });

    expect(getPageContext(11, { mode: "khatma" })).toEqual({
      page: 11,
      surahs: [2],
      juzs: [1],
      hizbs: [1, 2],
      rubs: [4, 5],
    });

    expect(getPageContext(62, { mode: "surah", surahNumber: 3 })).toEqual({
      page: 62,
      surahs: [3],
      juzs: [3, 4],
      hizbs: [6, 7],
      rubs: [24, 25],
    });
  });

  it("filters metadata by surah or juz mode", () => {
    expect(getPageContext(106, { mode: "juz", juzNumber: 6 })).toEqual({
      page: 106,
      surahs: [4, 5],
      juzs: [6],
      hizbs: [11],
      rubs: [42, 43],
    });
    expect(getPageContext(106, { mode: "surah", surahNumber: 4 })).toEqual({
      page: 106,
      surahs: [4],
      juzs: [6],
      hizbs: [11],
      rubs: [42],
    });
    expect(getPageContext(106, { mode: "surah", surahNumber: 96 })).toBeNull();

    expect(getPageContext(502, { mode: "juz", juzNumber: 25 })).toEqual({
      page: 502,
      surahs: [45],
      juzs: [25],
      hizbs: [50],
      rubs: [200],
    });
    expect(getPageContext(502, { mode: "juz", juzNumber: 26 })).toEqual({
      page: 502,
      surahs: [46],
      juzs: [26],
      hizbs: [51],
      rubs: [201],
    });
  });

  it("handles pages with several surahs", () => {
    expect(getPageContext(604, { mode: "khatma" })).toEqual({
      page: 604,
      surahs: [112, 113, 114],
      juzs: [30],
      hizbs: [60],
      rubs: [240],
    });
  });

  it("resolves one-page and two-page visible spreads", () => {
    const khatmaPages = Array.from({ length: 604 }, (_, index) => index + 1);
    expect(
      getVisibleReaderPages({
        pageNumbers: khatmaPages,
        currentPage: 5,
        twoPage: false,
      }),
    ).toEqual([5]);
    expect(
      getVisibleReaderPages({
        pageNumbers: khatmaPages,
        currentPage: 5,
        twoPage: true,
      }),
    ).toEqual([5, 6]);
    expect(
      getVisibleReaderPages({
        pageNumbers: khatmaPages,
        currentPage: 6,
        twoPage: true,
      }),
    ).toEqual([5, 6]);
    expect(
      getVisibleReaderPages({
        pageNumbers: khatmaPages,
        currentPage: 604,
        twoPage: true,
      }),
    ).toEqual([603, 604]);

    const surahPages = Array.from({ length: 48 }, (_, index) => index + 2);
    expect(
      getVisibleReaderPages({
        pageNumbers: surahPages,
        currentPage: 2,
        twoPage: true,
      }),
    ).toEqual([2, 3]);
    expect(
      getVisibleReaderPages({
        pageNumbers: surahPages,
        currentPage: 4,
        twoPage: true,
      }),
    ).toEqual([4, 5]);
    expect(
      getVisibleReaderPages({
        pageNumbers: [2, 3, 4],
        currentPage: 4,
        twoPage: true,
      }),
    ).toEqual([4]);
  });

  it("formats localized number ranges", () => {
    expect(formatNumberRange([4], "en")).toBe("4");
    expect(formatNumberRange([4, 5], "en")).toBe("4–5");
    expect(formatNumberRange([4, 5], "ar")).toBe("٤–٥");
    expect(formatNumberRange([1, 4], "en")).toBe("1 / 4");
  });

  it("maps global HizbQuarter values to the four Rub ordinals", () => {
    expect(getRubOrdinal(1)).toBe(1);
    expect(getRubOrdinal(4)).toBe(4);
    expect(getRubOrdinal(5)).toBe(1);
    expect(getRubOrdinal(24)).toBe(4);
    expect(getRubOrdinal(25)).toBe(1);
    expect(getRubOrdinal(240)).toBe(4);
  });
});
