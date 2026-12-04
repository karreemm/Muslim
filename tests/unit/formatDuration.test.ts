import { describe, expect, it } from "vitest";

import { formatDuration } from "@/lib/formatDuration";

describe("formatDuration", () => {
  it("formats durations below one hour as minutes and seconds", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65.9)).toBe("1:05");
  });

  it("formats one hour and above with hours", () => {
    expect(formatDuration(3600)).toBe("1:00:00");
    expect(formatDuration(7293)).toBe("2:01:33");
  });

  it("handles invalid values", () => {
    expect(formatDuration(Number.NaN)).toBe("0:00");
    expect(formatDuration(-5)).toBe("0:00");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});
