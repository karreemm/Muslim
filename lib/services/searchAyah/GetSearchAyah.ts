import { searchLocalQuran } from "@/utils/searchQuran";
import type { SearchResponse } from "@/types/searchAyah";

/**
 * Local Quran search wrapper kept for compatibility. The client search page
 * talks to `localSearchClient` directly and never calls `/api/search-quran`.
 */
export const searchAyahs = async (
  keyword: string,
  surah: string | number = "all",
  page: number = 1,
  limit: number = 20,
  wholeWord: boolean = true,
  _language: string = "ar",
): Promise<SearchResponse | null> => {
  if (!keyword || keyword.trim().length === 0) {
    return { count: 0, totalPages: 0, matches: [] };
  }
  return searchLocalQuran(keyword, surah, page, limit, wholeWord);
};
