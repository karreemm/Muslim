import { localAssetUrl } from "@/lib/assets";
import {
  DEFAULTS,
  MODEL_REGISTRY,
  REFERENCE,
  verifierKey,
} from "@tilawa/core";

import {
  QURAN_LAYOUT_INDEX_PATH,
  quranPageFontPath,
  quranPagePath,
} from "@/lib/quranLayout/config";
import {
  QURAN_OFFLINE_CACHE,
  QURAN_PAGE_COUNT,
  RECITATION_OFFLINE_CACHE,
} from "@/lib/offline/constants";
import { RECITATION_ORT_BASE } from "./constants";

const TILAWA_MODEL_CACHE = DEFAULTS.cacheName;
const TILAWA_MODEL_BASE_URL = "https://tilawa.models/";
const RECITATION_RUNTIME_FILES = [
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
] as const;

type AutoTierNavigator = Navigator & {
  deviceMemory?: number;
  userAgentData?: { mobile?: boolean };
};

interface RecitationOfflineEntry {
  url: string;
  href: string;
  allowQuranCacheShare: boolean;
}

function autoRecitationTierName(): "lite" | "full" {
  if (typeof navigator === "undefined") return "full";
  const nav = navigator as AutoTierNavigator;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 4) {
    return "lite";
  }
  const ua = nav.userAgent ?? "";
  if (
    /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1)
  ) {
    return "lite";
  }
  const mobile = nav.userAgentData?.mobile ?? /Android|Mobile/i.test(ua);
  return mobile ? "lite" : "full";
}

function resolveUrl(url: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://local.invalid";
  return new URL(url, origin).href;
}

function getEntries(): RecitationOfflineEntry[] {
  const entries: RecitationOfflineEntry[] = [];
  const layoutUrls = [QURAN_LAYOUT_INDEX_PATH];
  for (let page = 1; page <= QURAN_PAGE_COUNT; page += 1) {
    layoutUrls.push(quranPagePath(page), quranPageFontPath(page));
  }
  for (const url of layoutUrls) {
    entries.push({ url, href: resolveUrl(url), allowQuranCacheShare: true });
  }
  for (const file of RECITATION_RUNTIME_FILES) {
    const url = `${RECITATION_ORT_BASE}${file}`;
    entries.push({ url, href: resolveUrl(url), allowQuranCacheShare: false });
  }
  return entries;
}

export function getRecitationOfflineUrls(): string[] {
  return getEntries().map((entry) => entry.url);
}

async function readCacheUrlSet(cacheName: string): Promise<Set<string>> {
  try {
    if (!(await caches.has(cacheName))) return new Set();
    const cache = await caches.open(cacheName);
    const requests = await cache.keys();
    return new Set(requests.map((request) => request.url));
  } catch {
    return new Set();
  }
}

function hasCachedEntry(urls: Set<string>, href: string): boolean {
  if (urls.has(href)) return true;
  const localUrl = localAssetUrl(href);
  if (localUrl === href) return false;
  return urls.has(resolveUrl(localUrl));
}

/**
 * Downloads every asset the recitation feature needs in addition to the
 * Tilawa model/reference/verifier (which the SDK stores in its own
 * `tilawa-models` cache): Mushaf layout pages, page fonts, and the ONNX
 * Runtime WASM/JS files.
 *
 * Layout/font files already in the downloaded-Quran cache are reused when
 * present instead of duplicated. Progress reports the combined list size.
 */
export async function cacheRecitationOfflineData(
  onProgress?: (progress: { completed: number; total: number }) => void,
): Promise<void> {
  if (typeof caches === "undefined") return;

  const entries = getEntries();
  const total = entries.length;
  const [recitationKeys, quranKeys] = await Promise.all([
    readCacheUrlSet(RECITATION_OFFLINE_CACHE),
    readCacheUrlSet(QURAN_OFFLINE_CACHE),
  ]);
  const missing = entries.filter((entry) => {
    if (hasCachedEntry(recitationKeys, entry.href)) return false;
    if (entry.allowQuranCacheShare && hasCachedEntry(quranKeys, entry.href)) {
      return false;
    }
    return true;
  });

  let completed = total - missing.length;
  onProgress?.({ completed, total });
  if (missing.length === 0) return;

  const cache = await caches.open(RECITATION_OFFLINE_CACHE);
  let cursor = 0;
  let failed = false;
  const worker = async () => {
    while (!failed) {
      const index = cursor;
      cursor += 1;
      if (index >= missing.length) return;
      const entry = missing[index];
      const candidates = [entry.href];
      const localFallback = localAssetUrl(entry.href);
      if (localFallback !== entry.href) {
        candidates.push(resolveUrl(localFallback));
      }
      let response: Response | null = null;
      for (const candidate of candidates) {
        try {
          const result = await fetch(candidate, {
            cache: "no-store",
            credentials: entry.allowQuranCacheShare ? "same-origin" : "omit",
          });
          if (result.ok) {
            response = result;
            break;
          }
        } catch (error) {
          if (candidate === candidates[candidates.length - 1]) throw error;
        }
      }
      if (!response) {
        failed = true;
        throw new Error(`Failed to cache ${entry.url}`);
      }
      await cache.put(entry.href, response);
      completed += 1;
      if (completed === total || completed % 4 === 0) {
        onProgress?.({ completed, total });
      }
    }
  };

  const results = await Promise.allSettled(
    Array.from({ length: 6 }, () => worker()),
  );
  const failure = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  if (failure) throw failure.reason;
  onProgress?.({ completed: total, total });
}

/**
 * True when the device currently has all recitation assets for this device's
 * model tier available offline.
 */
export async function checkRecitationOfflineReady(): Promise<boolean> {
  if (typeof caches === "undefined") return false;

  const tierName = autoRecitationTierName();
  const tier =
    MODEL_REGISTRY.tiers.find((entry) => entry.tier === tierName) ??
    MODEL_REGISTRY.tiers[0];
  if (!tier) return false;

  const modelKey = `${tier.id}@${tier.version}/${tier.manifest.file}`;
  const verifier = MODEL_REGISTRY.verifier;
  const [recitationKeys, quranKeys, tilawaKeys] = await Promise.all([
    readCacheUrlSet(RECITATION_OFFLINE_CACHE),
    readCacheUrlSet(QURAN_OFFLINE_CACHE),
    readCacheUrlSet(TILAWA_MODEL_CACHE),
  ]);

  if (!tilawaKeys.has(`${TILAWA_MODEL_BASE_URL}${modelKey}`)) return false;
  if (!tilawaKeys.has(`${TILAWA_MODEL_BASE_URL}${REFERENCE.path}`)) return false;
  if (!verifier) return false;
  if (!tilawaKeys.has(`${TILAWA_MODEL_BASE_URL}${verifierKey(verifier)}`)) {
    return false;
  }

  for (const entry of getEntries()) {
    if (hasCachedEntry(recitationKeys, entry.href)) continue;
    if (entry.allowQuranCacheShare && hasCachedEntry(quranKeys, entry.href)) {
      continue;
    }
    return false;
  }
  return true;
}
