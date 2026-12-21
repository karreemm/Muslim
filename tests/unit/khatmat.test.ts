import { describe, expect, it } from "vitest";

import {
  advanceKhatmaPage,
  defaultKhatmaNames,
  rowStartPage,
  saveKhatmaAyah,
} from "@/lib/khatmat";
import type { Khatma } from "@/types/khatma";

function makeKhatma(overrides: Partial<Khatma> = {}): Khatma {
  return {
    id: "k1",
    ordinal: 1,
    nameAr: "ختمة ١",
    nameEn: "Khatma 1",
    page: 5,
    percent: 10,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe("rowStartPage", () => {
  it("returns the odd first page of a two-page row", () => {
    expect(rowStartPage(1, 2)).toBe(1);
    expect(rowStartPage(2, 2)).toBe(1);
    expect(rowStartPage(3, 2)).toBe(3);
    expect(rowStartPage(4, 2)).toBe(3);
  });

  it("keeps the exact page in one-page mode", () => {
    expect(rowStartPage(2, 1)).toBe(2);
    expect(rowStartPage(9, 1)).toBe(9);
  });
});

describe("advanceKhatmaPage", () => {
  it("advances to a later page and keeps the exact ayah anchor", () => {
    const khatma = makeKhatma({
      anchor: { page: 5, surahNumber: 2, ayahNumber: 10 },
    });

    const next = advanceKhatmaPage(khatma, 9, 20, 1, 100);

    expect(next.page).toBe(9);
    expect(next.percent).toBe(20);
    expect(next.anchor).toEqual({
      page: 5,
      surahNumber: 2,
      ayahNumber: 10,
    });
    expect(next.updatedAt).toBe(100);
  });

  it("does not regress to an earlier ayah", () => {
    const khatma = makeKhatma({
      page: 5,
      anchor: { page: 5, surahNumber: 2, ayahNumber: 20 },
    });
    expect(
      saveKhatmaAyah(
        khatma,
        { page: 5, surahNumber: 2, ayahNumber: 10 },
        50,
        1,
        100,
      ),
    ).toBe(khatma);
  });

  it("keeps the row start in two-page mode", () => {
    const next = advanceKhatmaPage(makeKhatma(), 8, 12, 2, 100);
    expect(next.page).toBe(7);
  });

  it("does not move backward when reading an earlier page", () => {
    const khatma = makeKhatma();
    expect(advanceKhatmaPage(khatma, 3, 5, 1, 100)).toBe(khatma);
  });

  it("only raises the percentage", () => {
    const khatma = makeKhatma({ percent: 40 });
    const next = advanceKhatmaPage(khatma, 5, 25, 1, 100);
    expect(next.percent).toBe(40);
  });
});

describe("saveKhatmaAyah", () => {
  it("uses an ayah on the same page", () => {
    const khatma = makeKhatma({ page: 5, percent: 30 });
    const next = saveKhatmaAyah(
      khatma,
      { page: 5, surahNumber: 2, ayahNumber: 3 },
      30,
      1,
      100,
    );

    expect(next.page).toBe(5);
    expect(next.anchor).toEqual({ page: 5, surahNumber: 2, ayahNumber: 3 });
  });

  it("uses an ayah on a later page and advances the page", () => {
    const khatma = makeKhatma({ page: 5 });
    const next = saveKhatmaAyah(
      khatma,
      { page: 9, surahNumber: 3, ayahNumber: 1 },
      20,
      1,
      100,
    );

    expect(next.page).toBe(9);
    expect(next.anchor?.page).toBe(9);
  });

  it("ignores an ayah on an earlier page", () => {
    const khatma = makeKhatma({ page: 9 });
    expect(
      saveKhatmaAyah(
        khatma,
        { page: 5, surahNumber: 2, ayahNumber: 3 },
        20,
        1,
        100,
      ),
    ).toBe(khatma);
  });

  it("compares rows, not pages, in two-page mode", () => {
    const khatma = makeKhatma({ page: 5 });
    const next = saveKhatmaAyah(
      khatma,
      { page: 6, surahNumber: 2, ayahNumber: 200 },
      40,
      2,
      100,
    );

    expect(next.page).toBe(5);
    expect(next.anchor?.page).toBe(6);
  });
});

describe("defaultKhatmaNames", () => {
  it("builds localized default names", () => {
    expect(defaultKhatmaNames(3)).toEqual({
      nameAr: "ختمة ٣",
      nameEn: "Khatma 3",
    });
  });
});
