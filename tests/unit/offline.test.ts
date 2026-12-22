import { describe, expect, it } from "vitest";

import {
  QURAN_OFFLINE_CACHE,
  formatOfflineBytes,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
import { cachedPathForUrl } from "@/lib/offline/constants";

describe("offline quran manifest", () => {
  it("lists all 604 layouts, 604 fonts, and shared assets", () => {
    const urls = getQuranOfflineUrls();
    expect(urls).toHaveLength(1210);
    expect(new Set(urls.map(cachedPathForUrl)).size).toBe(1210);
    expect(urls).toContain("/layout/index.json?v=af88d379b63f");
    expect(urls).toContain("/layout/pages/1.json?v=af88d379b63f");
    expect(urls).toContain("/layout/pages/604.json?v=af88d379b63f");
    expect(urls).toContain("/fonts/pages/p1.woff2?v=1");
    expect(urls).toContain("/fonts/pages/p604.woff2?v=1");
    expect(QURAN_OFFLINE_CACHE).toContain("af88d379b63f");
  });

  it("formats storage sizes safely", () => {
    expect(formatOfflineBytes(null, "en")).toBe("");
    expect(formatOfflineBytes(1024 * 1024 * 5, "en")).toBe("5 MB");
    expect(formatOfflineBytes(1024 * 1024 * 1024, "en")).toBe("1 GB");
    expect(formatOfflineBytes(1024 * 1024 * 5, "ar")).toContain("٥");
  });
});
