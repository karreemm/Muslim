import { describe, expect, it } from "vitest";

import {
  featureForEvent,
  featureFromPath,
  isExcludedAnalyticsPath,
  normalizeAnalyticsPath,
  resolveInsightsRange,
  sanitizeAnalyticsMetadata,
} from "@/lib/analytics/shared";

describe("normalizeAnalyticsPath", () => {
  it("strips locale prefixes and query strings", () => {
    expect(normalizeAnalyticsPath("/ar/read-quran?q=test#top")).toEqual({
      locale: "ar",
      path: "/read-quran",
    });
    expect(normalizeAnalyticsPath("/en")).toEqual({ locale: "en", path: "/" });
    expect(normalizeAnalyticsPath("/")).toEqual({ locale: null, path: "/" });
  });

  it("collapses dynamic route segments into templates", () => {
    expect(normalizeAnalyticsPath("/ar/read-quran/surah/2")).toEqual({
      locale: "ar",
      path: "/read-quran/surah/[n]",
    });
    expect(normalizeAnalyticsPath("/en/listen-quran/reciter/mp3quran.1.2/18")).toEqual({
      locale: "en",
      path: "/listen-quran/reciter/[id]/[surah]",
    });
    expect(
      normalizeAnalyticsPath("/ar/read-hadith/book/sahih-bukhari/chapter/12"),
    ).toEqual({
      locale: "ar",
      path: "/read-hadith/book/[slug]/chapter/[n]",
    });
    expect(normalizeAnalyticsPath("/en/azkar/category/15")).toEqual({
      locale: "en",
      path: "/azkar/category/[id]",
    });
    expect(normalizeAnalyticsPath("/ar/azkar/parent/daily")).toEqual({
      locale: "ar",
      path: "/azkar/parent/[id]",
    });
    expect(normalizeAnalyticsPath("/en/sadaqa-garya/memorial-slug")).toEqual({
      locale: "en",
      path: "/sadaqa-garya/[slug]",
    });
  });
});

describe("feature mapping", () => {
  it("maps route roots to feature keys", () => {
    expect(featureFromPath("/")).toBe("home");
    expect(featureFromPath("/read-quran/surah/[n]")).toBe("quran");
    expect(featureFromPath("/read-hadith")).toBe("hadith");
    expect(featureFromPath("/unknown")).toBe("other");
  });

  it("uses explicit overrides for feature actions", () => {
    expect(featureForEvent("pwa_install", "/read-quran")).toBe("app");
    expect(featureForEvent("recitation_model_downloaded", "/")).toBe("recitation");
    expect(featureForEvent("zekr_completed", "/")).toBe("azkar");
    expect(featureForEvent("page_view", "/radios")).toBe("radios");
  });

  it("excludes the private insights route", () => {
    expect(isExcludedAnalyticsPath("/en/insights")).toBe(true);
    expect(isExcludedAnalyticsPath("/ar/insights?x=1")).toBe(true);
    expect(isExcludedAnalyticsPath("/en/read-quran")).toBe(false);
  });
});

describe("sanitizeAnalyticsMetadata", () => {
  it("keeps only flat safe values and limits the number of keys", () => {
    const sanitized = sanitizeAnalyticsMetadata({
      valid: "  hello  ",
      count: 12,
      flag: true,
      nan: Number.NaN,
      nested: { secret: true },
      badKey: "x".repeat(200),
      long: "y".repeat(200),
      "bad key": "x",
      1: "number-key",
      extra1: "a",
      extra2: "b",
      extra3: "c",
      extra4: "d",
      extra5: "e",
      extra6: "f",
    });

    expect(sanitized).toMatchObject({
      valid: "hello",
      count: 12,
      flag: true,
      long: "y".repeat(120),
    });
    expect(Object.keys(sanitized).length).toBeLessThanOrEqual(8);
    expect(sanitized).not.toHaveProperty("nan");
    expect(sanitized).not.toHaveProperty("nested");
    expect(sanitized).not.toHaveProperty("bad key");
  });
});

describe("resolveInsightsRange", () => {
  it("defaults to 30d and parses valid ranges", () => {
    expect(resolveInsightsRange(undefined).key).toBe("30d");
    expect(resolveInsightsRange("7d")).toMatchObject({ key: "7d", days: 7 });
    expect(resolveInsightsRange(["all", "90d"])).toMatchObject({ key: "all", days: 0 });
    expect(resolveInsightsRange("bogus").key).toBe("30d");
  });
});
