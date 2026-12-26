import {
  QURAN_FONT_VERSION,
  QURAN_LAYOUT_INDEX_PATH,
  QURAN_LAYOUT_VERSION,
  QURAN_SURAH_NAMES_FONT_PATH,
  quranPageFontPath,
  quranPagePath,
} from "@/lib/quranLayout/config";

export const QURAN_PAGE_COUNT = 604;
export const QURAN_ESTIMATE_MB = 120;
export const SEARCH_INDEX_ESTIMATE_MB = 4;
export const QURAN_DOWNLOAD_ESTIMATE_MB =
  QURAN_ESTIMATE_MB + SEARCH_INDEX_ESTIMATE_MB;

export const QURAN_OFFLINE_CACHE = `muslim-quran-offline-l${QURAN_LAYOUT_VERSION}-f${QURAN_FONT_VERSION}`;
export const RECITATION_OFFLINE_CACHE = "muslim-recitation-offline-v1";
export const AUDIO_OFFLINE_CACHE = "muslim-audio-offline-v1";
export const SEARCH_INDEX_CACHE = "muslim-search-index-v1";
export const SEARCH_INDEX_URL = "/data/search-quran/quran-index.json";
export const LISTEN_CATALOG_URL = "/data/listenQuran/mp3quran-catalog.json";
export const OFFLINE_NAV_FLAG = "muslim-offline-nav-pending";

export function getQuranOfflineUrls(): string[] {
  const urls: string[] = [
    QURAN_LAYOUT_INDEX_PATH,
    QURAN_SURAH_NAMES_FONT_PATH,
  ];
  for (let page = 1; page <= QURAN_PAGE_COUNT; page += 1) {
    urls.push(quranPagePath(page), quranPageFontPath(page));
  }
  // A full Quran download includes the search index so offline search works
  // without opening Search first. The app install still skips it.
  urls.push(SEARCH_INDEX_URL);
  return urls;
}

export function cachedPathForUrl(url: string): string {
  try {
    return new URL(url, "http://offline.local").pathname;
  } catch {
    return url.split("?")[0];
  }
}

export function formatOfflineBytes(
  bytes: number | null | undefined,
  _language: string,
): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return "";
  }
  const format = (value: number) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
  const gb = 1024 ** 3;
  const mb = 1024 ** 2;
  if (bytes >= gb) return `${format(bytes / gb)} GB`;
  return `${format(bytes / mb)} MB`;
}
