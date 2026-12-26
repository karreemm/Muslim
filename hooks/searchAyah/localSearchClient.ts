import {
  SEARCH_INDEX_CACHE,
  SEARCH_INDEX_URL,
} from "@/lib/offline/constants";
import {
  prepareQuranSearchIndex,
  searchPreparedQuran,
  type PreparedQuranSearchIndex,
  type QuranIndexEntry,
} from "@/utils/searchQuranCore";
import type { SearchResponse } from "@/types/searchAyah";

interface SearchRequest {
  keyword: string;
  surah?: string | number;
  page?: number;
  limit?: number;
  wholeWord?: boolean;
}

let indexPromise: Promise<PreparedQuranSearchIndex> | null = null;

async function loadSearchIndex(): Promise<PreparedQuranSearchIndex> {
  if (!indexPromise) {
    indexPromise = (async () => {
      let cached: Response | undefined;
      if (typeof caches !== "undefined") {
        cached = await caches
          .match(SEARCH_INDEX_URL)
          .catch(() => undefined);
      }
      let response = cached;
      if (!response) {
        if (
          typeof navigator !== "undefined" &&
          navigator.onLine === false
        ) {
          throw new Error("SEARCH_INDEX_OFFLINE");
        }
        response = await fetch(SEARCH_INDEX_URL, { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`Search index request failed: ${response.status}`);
        }
        if (typeof caches !== "undefined") {
          const cache = await caches.open(SEARCH_INDEX_CACHE);
          await cache.put(SEARCH_INDEX_URL, response.clone());
        }
      }
      const entries = (await response.json()) as QuranIndexEntry[];
      return prepareQuranSearchIndex(entries);
    })().catch((error) => {
      indexPromise = null;
      throw error;
    });
  }
  return indexPromise;
}

export async function searchAyahLocally({
  keyword,
  surah = "all",
  page = 1,
  limit = 20,
  wholeWord = true,
}: SearchRequest): Promise<SearchResponse> {
  const normalized = keyword
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .trim();
  if (normalized.length < 2) {
    throw new Error("SHORT_QUERY");
  }
  const index = await loadSearchIndex();
  return searchPreparedQuran(index, keyword, surah, page, limit, wholeWord);
}
