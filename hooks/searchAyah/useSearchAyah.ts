import { useState, useCallback } from "react";
import { useTranslation } from "@/hooks/general/useTranslation";
import { searchAyahLocally } from "./localSearchClient";

import type { SearchResponse } from "@/types/searchAyah";

const ITEMS_PER_PAGE = 20;

export function useSearchAyah(_initialKeyword = "", initialWholeWord = false) {
  const { t } = useTranslation();

  const [keyword, setKeyword] = useState("");
  const [searchedKeyword, setSearchedKeyword] = useState("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [wholeWord, setWholeWord] = useState(initialWholeWord);

  const performSearch = useCallback(
    async (
      page: number = 1,
      keywordOverride?: string,
      wholeWordOverride?: boolean,
    ) => {
      const term = (keywordOverride ?? keyword).trim();
      const useWholeWord = wholeWordOverride ?? wholeWord;

      if (!term) {
        setResults(null);
        setHasSearched(false);
        return;
      }

      setIsLoading(true);
      setError("");

      if (page === 1) {
        setHasSearched(true);
        setCurrentPage(1);
        setSearchedKeyword(term);
      }

      try {
        const data = await searchAyahLocally({
          keyword: term,
          surah: "all",
          page,
          limit: ITEMS_PER_PAGE,
          wholeWord: useWholeWord,
        });
        setResults(data);
        setError("");
      } catch (err) {
        const message = err instanceof Error ? err.message : t("common.searchError");

        if (message === "SHORT_QUERY" || message.includes("short")) {
          setError(t("common.searchShort"));
        } else if (message === "SEARCH_INDEX_OFFLINE") {
          setError(t("searchAyah.offlineIndexMissing"));
        } else if (message === "TIMEOUT") {
          setError(t("common.searchTimeout"));
        } else {
          setError(t("common.searchError"));
        }

        setResults(null);
      } finally {
        setIsLoading(false);
      }
    },
    [keyword, wholeWord, t],
  );

  const changePage = useCallback(
    (newPage: number) => {
      setCurrentPage(newPage);
      performSearch(newPage);
    },
    [performSearch],
  );

  const clearSearch = useCallback(() => {
    setKeyword("");
    setSearchedKeyword("");
    setResults(null);
    setError("");
    setHasSearched(false);
    setCurrentPage(1);
  }, []);

  return {
    keyword,
    setKeyword,
    searchedKeyword,
    results,
    totalResults: results?.count ?? 0,
    totalPages: results?.totalPages ?? 0,
    isLoading,
    error,
    hasSearched,
    currentPage,
    wholeWord,
    setWholeWord,
    performSearch,
    changePage,
    clearSearch,
  };
}
