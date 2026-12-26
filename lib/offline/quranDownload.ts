import {
  QURAN_OFFLINE_CACHE,
  SEARCH_INDEX_CACHE,
  SEARCH_INDEX_URL,
  cachedPathForUrl,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";

export interface QuranDownloadStatus {
  /** Every full-download entry, including the search index, is cached. */
  complete: boolean;
  /** The Quran layout and fonts are cached. */
  baseComplete: boolean;
  completed: number;
  total: number;
}

/** True when a full-download URL is the Quran search index. */
export function isSearchIndexUrl(url: string): boolean {
  return cachedPathForUrl(url) === SEARCH_INDEX_URL;
}

/** Search index lives in the search cache; Quran files in the Quran cache. */
export function getQuranOfflineCacheName(url: string): string {
  return isSearchIndexUrl(url) ? SEARCH_INDEX_CACHE : QURAN_OFFLINE_CACHE;
}

async function readCachedPathSet(cacheName: string): Promise<Set<string>> {
  if (typeof caches === "undefined") return new Set();
  try {
    if (!(await caches.has(cacheName))) return new Set();
    const cache = await caches.open(cacheName);
    const requests = await cache.keys();
    return new Set(requests.map((request) => cachedPathForUrl(request.url)));
  } catch {
    return new Set();
  }
}

export async function checkQuranDownloadStatus(): Promise<QuranDownloadStatus> {
  const urls = getQuranOfflineUrls();
  const [quranCached, searchCached] = await Promise.all([
    readCachedPathSet(QURAN_OFFLINE_CACHE),
    readCachedPathSet(SEARCH_INDEX_CACHE),
  ]);

  let completed = 0;
  let baseTotal = 0;
  let baseCompleted = 0;
  for (const url of urls) {
    const path = cachedPathForUrl(url);
    const searchIndex = isSearchIndexUrl(url);
    const present = searchIndex
      ? searchCached.has(path)
      : quranCached.has(path);
    if (present) completed += 1;
    if (!searchIndex) {
      baseTotal += 1;
      if (present) baseCompleted += 1;
    }
  }

  return {
    complete: completed === urls.length,
    baseComplete: baseCompleted === baseTotal,
    completed,
    total: urls.length,
  };
}

/** Deleting the Quran download removes the full download and its search index. */
export async function removeQuranDownloadCaches(): Promise<void> {
  if (typeof caches === "undefined") return;
  await Promise.all(
    [QURAN_OFFLINE_CACHE, SEARCH_INDEX_CACHE].map((cacheName) =>
      caches.delete(cacheName).catch(() => false),
    ),
  );
}
