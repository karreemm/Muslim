import { describe, expect, it } from "vitest";

import {
  addDaysToDateKey,
  calculateWirdProgress,
  createAyahPosition,
  createKhatmaWird,
  diffDateKeys,
  estimateKhatmaDays,
  getAggregatedWirdActivity,
  getEstimateParts,
  getFirstWirdStartDate,
  getPageForAyah,
  getPageStartPosition,
  getWirdDayStatus,
  getWirdTarget,
  isValidWirdAmount,
} from "@/lib/wird/wird";
import type { Khatma, WirdDayRecord } from "@/types/khatma";

function makeKhatma(overrides: Partial<Khatma> = {}): Khatma {
  return {
    id: "k1",
    ordinal: 1,
    nameAr: "ختمة ١",
    nameEn: "Khatma 1",
    page: 1,
    percent: 0,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe("wird targets and boundaries", () => {
  it("maps ayahs to the reader layout pages", () => {
    expect(getPageForAyah(94, 5)).toBe(597);
    expect(createAyahPosition(5, 77)).toEqual({
      surahNumber: 5,
      ayahNumber: 77,
      page: 120,
    });
    expect(getPageStartPosition(62)).toEqual({
      surahNumber: 3,
      ayahNumber: 92,
      page: 62,
    });
  });

  it("calculates one Rub from the beginning", () => {
    expect(getWirdTarget(createAyahPosition(1, 1), "rub", 1)).toEqual({
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 2, ayahNumber: 25, page: 5 },
    });
  });

  it("starts from the remainder of the current unit", () => {
    expect(getWirdTarget(createAyahPosition(2, 20), "rub", 1)).toEqual({
      start: { surahNumber: 2, ayahNumber: 20, page: 4 },
      end: { surahNumber: 2, ayahNumber: 25, page: 5 },
    });
    expect(getWirdTarget(createAyahPosition(2, 26), "rub", 1)).toEqual({
      start: { surahNumber: 2, ayahNumber: 26, page: 5 },
      end: { surahNumber: 2, ayahNumber: 43, page: 7 },
    });
  });

  it("supports page, juz, and hizb units", () => {
    expect(getWirdTarget(createAyahPosition(1, 1), "page", 1)).toEqual({
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 1, ayahNumber: 7, page: 1 },
    });
    expect(getWirdTarget(createAyahPosition(2, 1), "page", 2)).toEqual({
      start: { surahNumber: 2, ayahNumber: 1, page: 2 },
      end: { surahNumber: 2, ayahNumber: 16, page: 3 },
    });
    expect(getWirdTarget(createAyahPosition(1, 1), "juz", 1)).toEqual({
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 2, ayahNumber: 141, page: 21 },
    });
    expect(getWirdTarget(createAyahPosition(1, 1), "hizb", 1)).toEqual({
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 2, ayahNumber: 74, page: 11 },
    });
    expect(getWirdTarget(createAyahPosition(1, 1), "hizb", 2)).toEqual({
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 2, ayahNumber: 141, page: 21 },
    });
  });

  it("validates unit limits and clamps targets at the end of the Quran", () => {
    expect(isValidWirdAmount("rub", 0)).toBe(false);
    expect(isValidWirdAmount("rub", 241)).toBe(false);
    expect(isValidWirdAmount("rub", 240)).toBe(true);
    expect(isValidWirdAmount("page", 604)).toBe(true);
    expect(isValidWirdAmount("juz", 30)).toBe(true);
    expect(isValidWirdAmount("hizb", 60)).toBe(true);
    expect(isValidWirdAmount("rub", 1)).toBe(true);

    expect(getWirdTarget(createAyahPosition(114, 6), "rub", 1)).toEqual({
      start: { surahNumber: 114, ayahNumber: 6, page: 604 },
      end: { surahNumber: 114, ayahNumber: 6, page: 604 },
    });
  });
});

describe("wird estimates and dates", () => {
  it("estimates khatma duration by unit", () => {
    expect(estimateKhatmaDays("rub", 1)).toBe(240);
    expect(estimateKhatmaDays("juz", 1)).toBe(30);
    expect(estimateKhatmaDays("hizb", 1)).toBe(60);
    expect(estimateKhatmaDays("page", 1)).toBe(604);
    expect(estimateKhatmaDays("rub", 2)).toBe(120);
  });

  it("splits durations into days, months, and years", () => {
    expect(getEstimateParts(15)).toEqual({
      totalDays: 15,
      years: 0,
      months: 0,
      days: 15,
    });
    expect(getEstimateParts(30)).toEqual({
      totalDays: 30,
      years: 0,
      months: 1,
      days: 0,
    });
    expect(getEstimateParts(604)).toEqual({
      totalDays: 604,
      years: 1,
      months: 7,
      days: 29,
    });
  });

  it("adds and compares local date keys", () => {
    expect(addDaysToDateKey("21-12-2026", 1)).toBe("22-12-2026");
    expect(addDaysToDateKey("31-12-2026", 1)).toBe("01-01-2027");
    expect(diffDateKeys("01-01-2027", "31-12-2026")).toBe(1);
  });
});

describe("daily wird progress and activity", () => {
  const day: WirdDayRecord = {
    dateKey: "21-12-2026",
    start: createAyahPosition(2, 26),
    end: createAyahPosition(2, 43),
    latest: createAyahPosition(2, 26),
    completed: false,
  };

  it("calculates progress from the latest saved ayah", () => {
    expect(calculateWirdProgress(day)).toBe(0);
    expect(
      calculateWirdProgress({
        ...day,
        latest: createAyahPosition(2, 35),
      }),
    ).toBe(50);
    expect(calculateWirdProgress({ ...day, completed: true })).toBe(100);
  });

  it("builds today's preview without persisting it, then reads the record", () => {
    const khatma = makeKhatma({
      wird: createKhatmaWird("rub", 1, "21-12-2026"),
    });
    const preview = getWirdDayStatus(khatma, "21-12-2026");
    expect(preview).toMatchObject({
      hasRecord: false,
      completed: false,
      progressPercent: 0,
      start: { surahNumber: 1, ayahNumber: 1, page: 1 },
      end: { surahNumber: 2, ayahNumber: 25, page: 5 },
    });

    const stored = makeKhatma({
      anchor: { surahNumber: 2, ayahNumber: 26, page: 5 },
      wird: {
        ...createKhatmaWird("rub", 1, "21-12-2026"),
        startDate: "01-01-2026",
        days: { "21-12-2026": day },
      },
    });
    expect(getWirdDayStatus(stored, "21-12-2026")?.hasRecord).toBe(true);
    expect(getWirdDayStatus(stored, "22-12-2026")).toMatchObject({
      hasRecord: false,
      start: { surahNumber: 2, ayahNumber: 26, page: 5 },
    });
  });

  it("aggregates activity across all khatmas from the first start date", () => {
    const dayA: WirdDayRecord = {
      dateKey: "21-12-2026",
      start: createAyahPosition(2, 26),
      end: createAyahPosition(2, 43),
      latest: createAyahPosition(2, 35),
      completed: false,
    };
    const dayB: WirdDayRecord = {
      ...dayA,
      completed: true,
    };
    const khatmas = [
      makeKhatma({
        id: "k1",
        wird: {
          ...createKhatmaWird("rub", 1, "20-12-2026"),
          startDate: "20-12-2026",
          days: { "21-12-2026": dayA },
        },
      }),
      makeKhatma({
        id: "k2",
        wird: {
          ...createKhatmaWird("rub", 1, "21-12-2026"),
          days: { "21-12-2026": dayB },
        },
      }),
    ];
    expect(getFirstWirdStartDate(khatmas)).toBe("20-12-2026");
    expect(getAggregatedWirdActivity(khatmas).get("21-12-2026")).toEqual({
      dateKey: "21-12-2026",
      percent: 75,
      completed: false,
      count: 2,
    });
  });
});
