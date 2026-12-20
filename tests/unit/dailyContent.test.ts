import { describe, expect, it } from "vitest";

import ayahData from "@/data/daily/ayah-of-the-day.json";
import hadithData from "@/data/daily/hadith-of-the-day.json";
import zekrData from "@/data/daily/zekr-of-the-day.json";
import {
  dateKeyToDayIndex,
  formatDailyZekrId,
  getDailyAyahById,
  getDailyAyahForDate,
  getDailyHadithById,
  getDailyHadithForDate,
  getDailySharePath,
  getDailyZekrForDate,
  isDailyType,
  parseDailyDateKey,
  parseDailyZekrId,
  resolveDailyRouteItem,
  resolveDailyZekrById,
} from "@/lib/services/daily/dailyContent";
import {
  clearHiddenType,
  isHiddenOnDate,
  markHiddenOnDate,
  sanitizeDailyHidden,
} from "@/lib/services/daily/dailyHidden";

describe("daily content selection", () => {
  it("starts at the beginning of the curated arrays on the epoch date", () => {
    expect(parseDailyDateKey("01-01-1970")).toEqual({
      dayIndex: 0,
      weekday: 4,
    });
    expect(getDailyAyahForDate("01-01-1970")).toEqual(ayahData[0]);
    expect(getDailyHadithForDate("01-01-1970")).toEqual(hadithData[0]);
  });

  it("advances by calendar day and wraps the ayah and hadith pools", () => {
    const dayOne = getDailyAyahForDate("02-01-1970");
    const dayTwo = getDailyAyahForDate("03-01-1970");
    expect(dayOne).toEqual(ayahData[1]);
    expect(dayTwo).toEqual(ayahData[2]);

    expect(getDailyAyahForDate("20-07-1970")).toEqual(ayahData[0]);
    expect(getDailyHadithForDate("20-07-1970")).toEqual(hadithData[0]);
  });

  it("uses the regular pool on normal days and the Friday pool on Fridays", () => {
    expect(getDailyZekrForDate("01-01-1970")).toEqual({
      c: "tasabih",
      i: 1,
      t: "tasbeeh",
    });
    expect(getDailyZekrForDate("03-01-1970")).toEqual({
      c: "tasabih",
      i: 3,
      t: "tasbeeh",
    });
    expect(getDailyZekrForDate("02-01-1970")).toEqual({
      c: "tasabih",
      i: 9,
      t: "salawat",
    });
    expect(getDailyZekrForDate("09-01-1970")).toEqual({
      c: "tasabih",
      i: 16,
      t: "salawat",
    });
  });

  it("resolves every daily zekr reference in the azkar dataset", () => {
    for (const ref of [...zekrData.pool, ...zekrData.fridayPool]) {
      const id = formatDailyZekrId(ref);
      expect(
        resolveDailyZekrById(id, "en"),
        `missing en zekr for ${id}`,
      ).not.toBeNull();
      expect(
        resolveDailyZekrById(id, "ar"),
        `missing ar zekr for ${id}`,
      ).not.toBeNull();
    }

    for (const date of [
      "02-01-2026",
      "09-01-2026",
      "16-01-2026",
      "23-01-2026",
      "03-01-2026",
      "04-01-2026",
      "05-01-2026",
    ]) {
      const ref = getDailyZekrForDate(date);
      expect(
        resolveDailyZekrById(formatDailyZekrId(ref), "en"),
        `missing en zekr for ${date}`,
      ).not.toBeNull();
    }
  });

  it("rejects invalid dates", () => {
    expect(() => dateKeyToDayIndex("31-02-2026")).toThrow("Invalid daily date");
    expect(() => dateKeyToDayIndex("2026-01-01")).toThrow("Invalid daily date");
  });
});

describe("daily route ids", () => {
  it("looks up ayah and hadith records by numeric id", () => {
    expect(getDailyAyahById("1")).toEqual(ayahData[0]);
    expect(getDailyHadithById(200)).toEqual(hadithData[199]);
    expect(getDailyAyahById("0")).toBeNull();
    expect(getDailyAyahById("abc")).toBeNull();
    expect(getDailyHadithById("201")).toBeNull();
  });

  it("parses and formats compound zekr ids", () => {
    expect(parseDailyZekrId("tasabih:1")).toEqual({
      categoryId: "tasabih",
      itemId: 1,
    });
    expect(parseDailyZekrId("quran_duas%3A1")).toEqual({
      categoryId: "quran_duas",
      itemId: 1,
    });
    expect(parseDailyZekrId("tasabih")).toBeNull();
    expect(parseDailyZekrId(":1")).toBeNull();
    expect(parseDailyZekrId("tasabih:0")).toBeNull();
    expect(formatDailyZekrId({ c: "quran_duas", i: 3 })).toBe("quran_duas:3");
  });

  it("builds shared paths and resolves route items", () => {
    expect(getDailySharePath("ayah", 1)).toBe("/daily/ayah/1");
    expect(getDailySharePath("zekr", "tasabih:1")).toBe(
      "/daily/zekr/tasabih%3A1",
    );

    const ayahItem = resolveDailyRouteItem("ayah", "1", "en");
    expect(ayahItem?.payload.type).toBe("ayah");
    expect(ayahItem?.titleKey).toBe("daily.ayahTitle");
    expect(ayahItem?.path).toBe("/daily/ayah/1");

    const hadithItem = resolveDailyRouteItem("hadith", "1", "ar");
    expect(hadithItem?.payload.type).toBe("hadith");
    expect(hadithItem?.titleKey).toBe("daily.hadithTitle");

    const zekrItem = resolveDailyRouteItem("zekr", "tasabih:1", "en");
    expect(zekrItem?.payload.type).toBe("zekr");
    expect(zekrItem?.path).toBe("/daily/zekr/tasabih%3A1");

    expect(resolveDailyRouteItem("zekr", "missing:1", "en")).toBeNull();
    expect(resolveDailyRouteItem("ayah", "999", "en")).toBeNull();
    expect(isDailyType("ayah")).toBe(true);
    expect(isDailyType("other")).toBe(false);
  });
});

describe("daily hidden state", () => {
  it("hides only on the stored date and restores on the next day", () => {
    const hidden = markHiddenOnDate({}, "ayah", "20-12-2026");
    expect(isHiddenOnDate(hidden, "ayah", "20-12-2026")).toBe(true);
    expect(isHiddenOnDate(hidden, "ayah", "21-12-2026")).toBe(false);
    expect(isHiddenOnDate(hidden, "hadith", "20-12-2026")).toBe(false);

    expect(clearHiddenType(hidden, "ayah")).toEqual({});
  });

  it("sanitizes malformed stored data", () => {
    expect(sanitizeDailyHidden(null)).toEqual({});
    expect(
      sanitizeDailyHidden({
        ayah: "20-12-2026",
        zekr: "invalid",
        hadith: 5,
      }),
    ).toEqual({ ayah: "20-12-2026" });
  });
});
