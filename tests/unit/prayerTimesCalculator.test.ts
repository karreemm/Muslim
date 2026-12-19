import { describe, expect, it } from "vitest";
import golden from "../fixtures/prayerTimes.golden.json";
import {
  addDaysToDateKey,
  calculatePrayerTimes,
  getDateKeyInTimeZone,
} from "@/lib/services/prayerTimes/calculatePrayerTimes";

const PRAYER_KEYS = [
  "Fajr",
  "Sunrise",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
] as const;

const EXPECTED_TIMEZONES: Record<string, string> = {
  cairo: "Africa/Cairo",
  alexandria: "Africa/Cairo",
  aswan: "Africa/Cairo",
  makkah: "Asia/Riyadh",
};

function minutes(value: string): number {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

describe("calculatePrayerTimes", () => {
  for (const city of golden.cities) {
    for (const [date, expected] of Object.entries(city.dates)) {
      it(`matches Aladhan golden times for ${city.name} on ${date}`, () => {
        expect(city.timezone).toBe(EXPECTED_TIMEZONES[city.key]);
        const actual = calculatePrayerTimes({
          date,
          latitude: city.latitude,
          longitude: city.longitude,
          timeZone: EXPECTED_TIMEZONES[city.key],
        });

        for (const key of PRAYER_KEYS) {
          const expectedMinutes = minutes(expected[key]);
          const actualMinutes = minutes(actual[key]);
          const diff = Math.abs(expectedMinutes - actualMinutes);
          expect(
            diff,
            `${city.name} ${date} ${key}: expected ${expected[key]}, got ${actual[key]}`,
          ).toBeLessThanOrEqual(1);
        }
      });
    }
  }

  it("returns a safe placeholder when an angle never reaches the horizon", () => {
    const result = calculatePrayerTimes({
      date: "21-06-2026",
      latitude: 70,
      longitude: 25,
      timeZone: "Europe/Oslo",
    });
    expect(result.Fajr).toBe("--:--");
    expect(result.Isha).toBe("--:--");
  });
});

describe("date helpers", () => {
  it("uses the target time zone for today's date", () => {
    const instant = new Date("2026-04-23T22:30:00.000Z");
    expect(getDateKeyInTimeZone("Africa/Cairo", instant)).toBe("24-04-2026");
    expect(getDateKeyInTimeZone("UTC", instant)).toBe("23-04-2026");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysToDateKey("31-12-2026", 1)).toBe("01-01-2027");
    expect(addDaysToDateKey("28-02-2026", 1)).toBe("01-03-2026");
  });
});
