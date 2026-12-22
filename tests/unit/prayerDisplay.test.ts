import { describe, expect, it } from "vitest";

import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  formatPrayerDateLabels,
  formatPrayerTime,
  formatPrayerTimer,
} from "@/lib/prayerDisplay";

describe("prayer display helpers", () => {
  it("formats prayer times for English and Arabic", () => {
    expect(formatPrayerTime("05:14", "en")).toBe("5:14 AM");
    expect(formatPrayerTime("16:59", "en")).toBe("4:59 PM");
    expect(formatPrayerTime("05:14", "ar")).toBe("٥:١٤ ص");
    expect(formatPrayerTime("16:59", "ar")).toBe("٤:٥٩ م");
    expect(formatPrayerTime(undefined, "en")).toBe("--:--");
  });

  it("formats localized countdown timers", () => {
    expect(formatPrayerTimer("08:52:00", "en")).toBe("08 : 52 : 00");
    expect(formatPrayerTimer("08:52:00", "ar")).toBe("٠٨ : ٥٢ : ٠٠");
  });

  it("formats weekday, Gregorian, and Hijri date labels", () => {
    expect(formatPrayerDateLabels("22-12-2026", "en")).toEqual({
      gregorian: "Tuesday, December 22, 2026",
      hijri: "Rajab 13, 1448 AH",
    });
    expect(formatPrayerDateLabels("22-12-2026", "ar")).toEqual({
      gregorian: "الثلاثاء، ٢٢ ديسمبر ٢٠٢٦",
      hijri: "١٣ رجب ١٤٤٨ هـ",
    });
    expect(formatPrayerDateLabels("not-a-date", "en")).toEqual({
      gregorian: "not-a-date",
      hijri: "not-a-date",
    });
  });

  it("keeps all six prayer labels available in both languages", () => {
    expect(PRAYER_KEYS).toHaveLength(6);
    for (const key of PRAYER_KEYS) {
      expect(PRAYER_LABELS.en[key]).toBeTruthy();
      expect(PRAYER_LABELS.ar[key]).toBeTruthy();
    }
  });
});
