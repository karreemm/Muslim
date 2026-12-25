import { describe, expect, it } from "vitest";

import {
  fontSourceList,
  localAssetUrl,
  normalizeAssetBaseUrl,
  resolveAssetUrl,
} from "@/lib/assets";

describe("asset base resolution", () => {
  it("falls back to local paths when the base is empty or invalid", () => {
    expect(normalizeAssetBaseUrl(undefined)).toBe("");
    expect(normalizeAssetBaseUrl("")).toBe("");
    expect(normalizeAssetBaseUrl("/")).toBe("");
    expect(normalizeAssetBaseUrl("not-a-url")).toBe("");
    expect(resolveAssetUrl("/layout/index.json?v=1", "")).toBe("/layout/index.json?v=1");
    expect(resolveAssetUrl("/layout/index.json?v=1", "/relative")).toBe(
      "/layout/index.json?v=1",
    );
  });

  it("normalizes an external base and joins asset paths", () => {
    expect(normalizeAssetBaseUrl("https://assets.muslim-app.com///")).toBe(
      "https://assets.muslim-app.com",
    );
    expect(
      resolveAssetUrl("/fonts/pages/p1.woff2?v=1", "https://assets.muslim-app.com/"),
    ).toBe("https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1");
    expect(resolveAssetUrl("layout/index.json", "https://cdn.example/path/")).toBe(
      "https://cdn.example/path/layout/index.json",
    );
  });

  it("maps external asset URLs back to local fallback paths", () => {
    expect(
      localAssetUrl(
        "https://assets.muslim-app.com/layout/pages/1.json?v=abc",
        "https://assets.muslim-app.com/",
      ),
    ).toBe("/layout/pages/1.json?v=abc");
    expect(
      localAssetUrl(
        "https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1",
        "https://assets.muslim-app.com",
      ),
    ).toBe("/fonts/pages/p1.woff2?v=1");
    expect(
      localAssetUrl(
        "https://other.example/layout/pages/1.json",
        "https://assets.muslim-app.com",
      ),
    ).toBe("https://other.example/layout/pages/1.json");
  });

  it("builds font source lists with an optional local fallback", () => {
    expect(
      fontSourceList(
        "https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1",
        "/fonts/pages/p1.woff2?v=1",
      ),
    ).toBe(
      "url('https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1') format('woff2'), url('/fonts/pages/p1.woff2?v=1') format('woff2')",
    );
    expect(
      fontSourceList(
        "https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1",
        "https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1",
      ),
    ).toBe(
      "url('https://assets.muslim-app.com/fonts/pages/p1.woff2?v=1') format('woff2')",
    );
  });
});
