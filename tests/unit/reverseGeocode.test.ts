import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearReverseGeocodeCache,
  reverseGeocode,
} from "@/lib/services/location/reverseGeocode";

const englishPlace = {
  city: "Cairo",
  locality: "Bulaq Abu al Ila",
  principalSubdivision: "Al Qahirah",
  countryName: "Egypt",
  latitude: 30.0444,
  longitude: 31.2357,
};

const arabicPlace = {
  city: "القاهرة",
  locality: "بولاق أبو العلا",
  principalSubdivision: "محافظة القاهرة",
  countryName: "مصر",
  latitude: 30.0444,
  longitude: 31.2357,
};

function mockSuccessfulFetch(payload: {
  en: typeof englishPlace;
  ar: typeof arabicPlace;
}) {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const language = new URL(String(input)).searchParams.get(
        "localityLanguage",
      );
      return Promise.resolve({
        ok: true,
        json: async () => (language === "ar" ? payload.ar : payload.en),
      });
    }),
  );
}

describe("reverseGeocode", () => {
  beforeEach(() => {
    clearReverseGeocodeCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns localized names and keeps the supplied coordinates", async () => {
    mockSuccessfulFetch({ en: englishPlace, ar: arabicPlace });

    const place = await reverseGeocode({
      latitude: 30.0444,
      longitude: 31.2357,
    });

    expect(place?.name).toEqual({
      en: "Bulaq Abu al Ila, Cairo",
      ar: "بولاق أبو العلا، القاهرة",
    });
    expect(place?.city).toEqual({ en: "Cairo", ar: "القاهرة" });
    expect(place?.country).toEqual({ en: "Egypt", ar: "مصر" });
    expect(place?.coordinates).toEqual({
      latitude: 30.0444,
      longitude: 31.2357,
    });
  });

  it("omits the governorate and country from the display name", async () => {
    mockSuccessfulFetch({ en: englishPlace, ar: arabicPlace });

    const place = await reverseGeocode({
      latitude: 30.0444,
      longitude: 31.2357,
    });

    expect(place?.name?.en).toBe("Bulaq Abu al Ila, Cairo");
    expect(place?.name?.ar).toBe("بولاق أبو العلا، القاهرة");
    expect(place?.name?.en).not.toContain("Al Qahirah");
    expect(place?.name?.ar).not.toContain("محافظة القاهرة");
    expect(place?.name?.en).not.toContain("Egypt");
    expect(place?.name?.ar).not.toContain("مصر");
  });

  it("uses approximate IP coordinates when no coordinate is supplied", async () => {
    mockSuccessfulFetch({ en: englishPlace, ar: arabicPlace });

    const place = await reverseGeocode();

    expect(place?.coordinates).toEqual({
      latitude: 30.0444,
      longitude: 31.2357,
    });
    expect(place?.city?.en).toBe("Cairo");
  });

  it("returns null when both language requests fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 503,
          json: async () => ({}),
        }),
      ),
    );

    await expect(
      reverseGeocode({ latitude: 30, longitude: 31 }),
    ).resolves.toBeNull();
  });
});
