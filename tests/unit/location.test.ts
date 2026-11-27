import { describe, expect, it } from "vitest";
import { findNearestGovernorate } from "@/lib/location";

describe("findNearestGovernorate", () => {
  it("finds Cairo from its coordinates", () => {
    expect(findNearestGovernorate({ latitude: 30.0444, longitude: 31.2357 })?.en).toBe(
      "Cairo",
    );
  });

  it("finds Giza from Giza coordinates", () => {
    expect(findNearestGovernorate({ latitude: 30.0131, longitude: 31.2089 })?.en).toBe(
      "Giza",
    );
  });

  it("finds Alexandria from Alexandria coordinates", () => {
    expect(findNearestGovernorate({ latitude: 31.2001, longitude: 29.9187 })?.en).toBe(
      "Alexandria",
    );
  });

  it("returns null outside the governorate radius", () => {
    expect(findNearestGovernorate({ latitude: 48.8566, longitude: 2.3522 })).toBeNull();
  });

  it("returns null without coordinates", () => {
    expect(findNearestGovernorate(null)).toBeNull();
    expect(findNearestGovernorate(undefined)).toBeNull();
  });
});
