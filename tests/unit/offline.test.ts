import { describe, expect, it } from "vitest";

import { assetUrl } from "@/lib/assets";
import {
  QURAN_DOWNLOAD_ESTIMATE_MB,
  QURAN_ESTIMATE_MB,
  QURAN_OFFLINE_CACHE,
  SEARCH_INDEX_ESTIMATE_MB,
  SEARCH_INDEX_URL,
  formatOfflineBytes,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
import { cachedPathForUrl } from "@/lib/offline/constants";
import { coreOfflineRoutes } from "@/lib/offline/coreRoutes";

describe("core offline routes", () => {
  it("keeps the installed set small and serves nested azkar from one page", () => {
    const routes = coreOfflineRoutes("en");
    expect(routes).toContain("/en");
    expect(routes).toContain("/en/prayer-times");
    expect(routes).toContain("/en/qibla");
    expect(routes).toContain("/en/search-ayah");
    expect(routes).toContain("/en/read-hadith");
    expect(routes).toContain("/en/read-quran");
    expect(routes).toContain("/en/azkar");
    expect(routes).not.toContain("/en/azkar/parent/daily");
    expect(routes).not.toContain("/en/azkar/category/tasabih");
    expect(routes.length).toBeLessThan(30);
  });
});

describe("offline quran manifest", () => {
  it("lists all 604 layouts, 604 fonts, shared assets, and the search index", () => {
    const urls = getQuranOfflineUrls();
    expect(urls).toHaveLength(1211);
    expect(new Set(urls.map(cachedPathForUrl)).size).toBe(1211);
    expect(urls).toContain(assetUrl("/layout/index.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/layout/pages/1.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/layout/pages/604.json?v=af88d379b63f"));
    expect(urls).toContain(assetUrl("/fonts/pages/p1.woff2?v=1"));
    expect(urls).toContain(assetUrl("/fonts/pages/p604.woff2?v=1"));
    expect(urls).toContain(SEARCH_INDEX_URL);
    expect(QURAN_OFFLINE_CACHE).toContain("af88d379b63f");
  });

  it("counts the search index in the Quran download size estimate", () => {
    expect(SEARCH_INDEX_ESTIMATE_MB).toBe(4);
    expect(QURAN_DOWNLOAD_ESTIMATE_MB).toBe(
      QURAN_ESTIMATE_MB + SEARCH_INDEX_ESTIMATE_MB,
    );
    expect(QURAN_DOWNLOAD_ESTIMATE_MB).toBe(124);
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
