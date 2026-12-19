import { describe, expect, it } from "vitest";
import {
  PRAYER_WINDOW_MINUTES,
  formatDuration,
  getPrayerWindowState,
  parsePrayerTimeToSeconds,
} from "@/hooks/prayerTimes/prayerWindow";
import type { PrayerTimings } from "@/lib/services/prayerTimes/GetPrayerTimes";

const timings: PrayerTimings = {
  Fajr: "05:00",
  Sunrise: "06:30",
  Dhuhr: "07:00",
  Asr: "15:00",
  Maghrib: "18:00",
  Isha: "19:00",
};

function at(hours: number, minutes: number, seconds = 0): Date {
  return new Date(2026, 0, 1, hours, minutes, seconds, 0);
}

describe("prayer window", () => {
  it("uses a fifteen minute window by default", () => {
    expect(PRAYER_WINDOW_MINUTES).toBe(15);
  });

  it("shows the current prayer exactly at its start time", () => {
    const state = getPrayerWindowState(timings, at(7, 0));

    expect(state.currentPrayer).toBe("Dhuhr");
    expect(state.currentPrayerStart).toBe("07:00");
    expect(state.elapsedSeconds).toBe(0);
    expect(state.isCurrentWindow).toBe(true);
    expect(state.nextPrayer).toBe("Asr");
  });

  it("keeps the current prayer until the window ends", () => {
    const state = getPrayerWindowState(timings, at(7, 14, 59));

    expect(state.currentPrayer).toBe("Dhuhr");
    expect(state.elapsedSeconds).toBe(14 * 60 + 59);
    expect(state.isCurrentWindow).toBe(true);
  });

  it("switches to the next prayer at exactly fifteen minutes", () => {
    const state = getPrayerWindowState(timings, at(7, 15));

    expect(state.currentPrayer).toBeNull();
    expect(state.isCurrentWindow).toBe(false);
    expect(state.nextPrayer).toBe("Asr");
    expect(state.remainingSeconds).toBe(7 * 60 * 60 + 45 * 60);
  });

  it("does not treat sunrise as a prayer", () => {
    const state = getPrayerWindowState(timings, at(6, 35));

    expect(state.currentPrayer).toBeNull();
    expect(state.nextPrayer).toBe("Dhuhr");
  });

  it("wraps to tomorrow's Fajr after Isha", () => {
    const state = getPrayerWindowState(timings, at(23, 0));

    expect(state.currentPrayer).toBeNull();
    expect(state.nextPrayer).toBe("Fajr");
    expect(state.remainingSeconds).toBe(6 * 60 * 60);
  });

  it("uses tomorrow's Fajr time after Isha when provided", () => {
    const state = getPrayerWindowState(timings, at(23, 0), 15, "05:10");

    expect(state.nextPrayer).toBe("Fajr");
    expect(state.nextPrayerStart).toBe("05:10");
    expect(state.remainingSeconds).toBe(6 * 60 * 60 + 10 * 60);
  });

  it("returns an empty state when timings are unavailable", () => {
    expect(getPrayerWindowState(null)).toEqual({
      currentPrayer: null,
      currentPrayerStart: null,
      elapsedSeconds: 0,
      nextPrayer: null,
      nextPrayerStart: null,
      remainingSeconds: 0,
      isCurrentWindow: false,
    });
  });
});

describe("prayer time parsing", () => {
  it("parses valid clock values into seconds", () => {
    expect(parsePrayerTimeToSeconds("00:00")).toBe(0);
    expect(parsePrayerTimeToSeconds("05:30")).toBe(5 * 3600 + 30 * 60);
    expect(parsePrayerTimeToSeconds("23:59")).toBe(23 * 3600 + 59 * 60);
  });

  it("rejects invalid clock values", () => {
    expect(parsePrayerTimeToSeconds(undefined)).toBeNull();
    expect(parsePrayerTimeToSeconds("")).toBeNull();
    expect(parsePrayerTimeToSeconds("24:00")).toBeNull();
    expect(parsePrayerTimeToSeconds("05:60")).toBeNull();
    expect(parsePrayerTimeToSeconds("not-a-time")).toBeNull();
  });

  it("formats durations without negative values", () => {
    expect(formatDuration(0)).toBe("00:00:00");
    expect(formatDuration(3723)).toBe("01:02:03");
    expect(formatDuration(-10)).toBe("00:00:00");
  });
});
