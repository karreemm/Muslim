import { describe, expect, it } from "vitest";

import { assetUrl } from "@/lib/assets";
import {
  QURAN_OFFLINE_CACHE,
  formatOfflineBytes,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
import { cachedPathForUrl } from "@/lib/offline/constants";
import { coreOfflineRoutes } from "@/lib/offline/coreRoutes";

describe("core offline routes", () => {
  it("includes every azkar parent/category plus local feature and notice pages", () => {
    const routes = coreOfflineRoutes("en");
    expect(routes).toContain("/en");
    expect(routes).toContain("/en/prayer-times");
    expect(routes).toContain("/en/qibla");
    expect(routes).toContain("/en/search-ayah");
    expect(routes).toContain("/en/read-hadith");
    expect(routes).toContain("/en/read-quran");
    expect(routes).toContain("/en/azkar/category/tasabih");
    expect(routes.filter((route) => route.includes("/azkar/parent/"))).toHaveLength(11);
    expect(routes.filter((route) => route.includes("/azkar/category/"))).toHaveLength(134);
  });
});

describe("offline quran manifest", () => {
  it("lists all 604 layouts, 604 fonts, and shared assets", () => {
    const urls = getQuranOfflineUrls();
    expect(urls).toHaveLength(1210);
    expect(new Set(urls.map(cachedPathForUrl)).size).toBe(1210);
    expect(urls).toContain(assetUrl("/layout/index.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/layout/pages/1.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/layout/pages/604.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/fonts/pages/p1.woff2?v=1"));
    expect(urls).toContain(assetUrl("/fonts/pages/p604.woff2?v=1"));
    expect(QURAN_OFFLINE_CACHE).toContain("af88d379b63f");
  });

  it("matches cached paths across local and external asset origins", () => {
    expect(
      cachedPathForUrl(
        "https://assets.muslim-app.com/layout/pages/1.json?v=af88d379b63f",
      ),
    ).toBe("/layout/pages/1.json");
    expect(cachedPathForUrl("/fonts/pages/p1.woff2?v=1")).toBe(
      "/fonts/pages/p1.woff2",
    );
  });

  it("formats storage sizes safely", () => {
    expect(formatOfflineBytes(null, "en")).toBe("");
    expect(formatOfflineBytes(1024 * 1024 * 5, "en")).toBe("5 MB");
    expect(formatOfflineBytes(1024 * 1024 * 1024, "en")).toBe("1 GB");
    expect(formatOfflineBytes(1024 * 1024 * 5, "ar")).toBe("5 MB");
  });
});
