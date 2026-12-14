import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDateFormatting } from "@/hooks/prayerTimes/useDateFormatting";

describe("useDateFormatting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("replaces a stale server date with the current client date on mount", () => {
    vi.setSystemTime(new Date(2026, 0, 2, 0, 30));
    const staleFormatted = {
      gregorian: { en: "1 January, 2026", ar: "stale" },
      hijri: { en: "stale", ar: "stale" },
    };

    const { result, unmount } = renderHook(() =>
      useDateFormatting("01-01-2026", staleFormatted),
    );

    expect(result.current.date).toBe("02-01-2026");
    expect(result.current.formattedDates.gregorian.en).toBe("2 January, 2026");
    unmount();
  });

  it("rolls the date over after local midnight while the page stays open", () => {
    vi.setSystemTime(new Date(2026, 0, 1, 23, 59, 59));

    const { result, unmount } = renderHook(() => useDateFormatting());
    expect(result.current.date).toBe("01-01-2026");

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    expect(result.current.date).toBe("02-01-2026");
    expect(result.current.formattedDates.gregorian.en).toBe("2 January, 2026");
    unmount();
  });
});
