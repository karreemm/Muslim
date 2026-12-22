import quranIndex from "../data/searchQuran/quran-index.json";
import {
  prepareQuranSearchIndex,
  searchPreparedQuran,
  type QuranIndexEntry,
} from "./searchQuranCore";

const index = prepareQuranSearchIndex(quranIndex as unknown as QuranIndexEntry[]);

export function searchLocalQuran(
  keyword: string,
  surah: string | number = "all",
  page: number = 1,
  limit: number = 20,
  wholeWord: boolean = true,
) {
  return searchPreparedQuran(index, keyword, surah, page, limit, wholeWord);
}

export type { QuranIndexEntry } from "./searchQuranCore";
