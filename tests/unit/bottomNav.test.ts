import { beforeEach, describe, expect, it } from "vitest";

import {
  readBottomNav,
  sanitizeBottomNav,
  writeBottomNav,
} from "@/lib/bottomNav";
import { DEFAULT_BOTTOM_NAV_IDS } from "@/constants/navigation";
import { STORAGE_KEYS } from "@/lib/storage";

beforeEach(() => {
  window.localStorage.clear();
});

describe("bottom navigation storage", () => {
  it("uses the documented key and default list", () => {
    expect(STORAGE_KEYS.bottomNav).toBe("bottomNav:v1");
    expect(readBottomNav()).toEqual([...DEFAULT_BOTTOM_NAV_IDS]);
  });

  it("drops unknown and duplicate ids", () => {
    expect(
      sanitizeBottomNav(["home", "read", "read", "unknown", "listen"]),
    ).toEqual(["home", "read", "listen"]);
  });

  it("caps the list at four items", () => {
    expect(
      sanitizeBottomNav(["home", "read", "listen", "prayer", "qibla", "adhkar"]),
    ).toEqual(["home", "read", "listen", "prayer"]);
  });

  it("restores home when a stored value omits it", () => {
    expect(sanitizeBottomNav(["read", "listen", "prayer"])).toEqual([
      "home",
      "read",
      "listen",
      "prayer",
    ]);
  });

  it("falls back when fewer than two valid items remain", () => {
    expect(sanitizeBottomNav(["home"])).toEqual([...DEFAULT_BOTTOM_NAV_IDS]);
    expect(sanitizeBottomNav(["nope", "also-nope"])).toEqual([
      ...DEFAULT_BOTTOM_NAV_IDS,
    ]);
  });

  it("falls back for malformed JSON", () => {
    window.localStorage.setItem(STORAGE_KEYS.bottomNav, "{not-json");
    expect(readBottomNav()).toEqual([...DEFAULT_BOTTOM_NAV_IDS]);
  });

  it("round-trips a custom bar", () => {
    writeBottomNav(["home", "qibla", "adhkar"]);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.bottomNav) ?? "[]")).toEqual(
      ["home", "qibla", "adhkar"],
    );
    expect(readBottomNav()).toEqual(["home", "qibla", "adhkar"]);
  });

  it("sanitizes values before writing", () => {
    // @ts-expect-error deliberately exercising a malformed stored value
    writeBottomNav(["home", "read", "read", "unknown"]);
    expect(readBottomNav()).toEqual(["home", "read"]);
  });
});
