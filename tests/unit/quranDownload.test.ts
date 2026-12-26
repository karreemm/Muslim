// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AUDIO_OFFLINE_CACHE,
  QURAN_OFFLINE_CACHE,
  SEARCH_INDEX_CACHE,
  SEARCH_INDEX_URL,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
import {
  checkQuranDownloadStatus,
  getQuranOfflineCacheName,
  isSearchIndexUrl,
  removeQuranDownloadCaches,
} from "@/lib/offline/quranDownload";

function createFakeCacheStorage(initial: Record<string, string[]> = {}) {
  const store = new Map<string, Map<string, Response>>();
  for (const [name, urls] of Object.entries(initial)) {
    store.set(name, new Map(urls.map((url) => [url, new Response("cached")])));
  }
  return {
    store,
    async keys() {
      return [...store.keys()];
    },
    async has(name: string) {
      return store.has(name);
    },
    async delete(name: string) {
      return store.delete(name);
    },
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name)!;
      return {
        async keys() {
          return [...entries.keys()].map((url) => ({ url }));
        },
        async match(request: string) {
          return entries.get(request);
        },
        async put(request: string, response: Response) {
          entries.set(request, response);
        },
      };
    },
    async match(request: string) {
      for (const entries of store.values()) {
        if (entries.has(request)) return entries.get(request);
      }
      return undefined;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("quran download cache layout", () => {
  it("stores the search index in the search cache and everything else in the Quran cache", () => {
    expect(isSearchIndexUrl(SEARCH_INDEX_URL)).toBe(true);
    expect(getQuranOfflineCacheName(SEARCH_INDEX_URL)).toBe(SEARCH_INDEX_CACHE);
    expect(getQuranOfflineCacheName("/layout/pages/1.json")).toBe(
      QURAN_OFFLINE_CACHE,
    );
    expect(isSearchIndexUrl("/layout/pages/1.json")).toBe(false);
  });

  it("treats an older layout/fonts-only download as readable but incomplete until the index arrives", async () => {
    const urls = getQuranOfflineUrls();
    const baseUrls = urls.filter((url) => !isSearchIndexUrl(url));
    vi.stubGlobal(
      "caches",
      createFakeCacheStorage({
        [QURAN_OFFLINE_CACHE]: baseUrls,
      }),
    );

    await expect(checkQuranDownloadStatus()).resolves.toEqual({
      complete: false,
      baseComplete: true,
      completed: 1210,
      total: 1211,
    });

    const cacheStorage = createFakeCacheStorage({
      [QURAN_OFFLINE_CACHE]: baseUrls,
      [SEARCH_INDEX_CACHE]: [SEARCH_INDEX_URL],
    });
    vi.stubGlobal("caches", cacheStorage);

    await expect(checkQuranDownloadStatus()).resolves.toEqual({
      complete: true,
      baseComplete: true,
      completed: 1211,
      total: 1211,
    });
  });

  it("reports an incomplete status when Quran layouts/fonts are missing", async () => {
    vi.stubGlobal(
      "caches",
      createFakeCacheStorage({
        [QURAN_OFFLINE_CACHE]: ["/layout/pages/1.json"],
        [SEARCH_INDEX_CACHE]: [SEARCH_INDEX_URL],
      }),
    );

    const status = await checkQuranDownloadStatus();
    expect(status.baseComplete).toBe(false);
    expect(status.complete).toBe(false);
    expect(status.total).toBe(1211);
  });

  it("removes the search index with the Quran download without touching other audio caches", async () => {
    const cacheStorage = createFakeCacheStorage({
      [QURAN_OFFLINE_CACHE]: ["/layout/pages/1.json"],
      [SEARCH_INDEX_CACHE]: [SEARCH_INDEX_URL],
      [AUDIO_OFFLINE_CACHE]: ["https://example.test/audio.mp3"],
    });
    vi.stubGlobal("caches", cacheStorage);

    await removeQuranDownloadCaches();

    await expect(caches.keys()).resolves.toEqual([AUDIO_OFFLINE_CACHE]);
    expect(cacheStorage.store.has(QURAN_OFFLINE_CACHE)).toBe(false);
    expect(cacheStorage.store.has(SEARCH_INDEX_CACHE)).toBe(false);
  });
});
