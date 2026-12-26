import { useState, useEffect, useCallback, useRef } from "react";
import { Hadith, PaginatedResponse } from "@/types/hadith";
import {
  getChapterHadiths,
  searchHadiths,
  searchHadithByNumber,
} from "@/lib/services/readHadith/HadithApiService";
import { useFavoriteHadiths } from "@/context/favourites/FavoriteHadithsContext";
import { removeDiacritics, toEnglishNumber } from "@/utils/helpers";

export interface InitialChapterHadiths {
  hadiths: Hadith[];
  currentPage: number;
  totalPages: number;
  totalHadiths: number;
}

export function useChapterHadiths(
  bookSlug: string,
  chapterNumber: string,
  itemsPerPage: number = 10,
  initial?: InitialChapterHadiths,
) {
  const [hadithNumber, setHadithNumber] = useState<string | null>(null);
  const [hadiths, setHadiths] = useState<Hadith[]>(initial?.hadiths ?? []);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(initial?.currentPage ?? 1);
  const [totalPages, setTotalPages] = useState(initial?.totalPages ?? 1);
  const [totalHadiths, setTotalHadiths] = useState(initial?.totalHadiths ?? 0);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const skipInitialFetchRef = useRef(Boolean(initial));

  useEffect(() => {
    const syncHadithFromUrl = () => {
      const value = new URLSearchParams(window.location.search).get("hadith");
      setHadithNumber(value);
    };

    syncHadithFromUrl();
    window.addEventListener("popstate", syncHadithFromUrl);
    return () => window.removeEventListener("popstate", syncHadithFromUrl);
  }, []);

  const showingSingleHadith = !!hadithNumber && !isSearching;

  const { favoriteHadiths, addFavoriteHadith, removeFavoriteHadith } =
    useFavoriteHadiths();

  useEffect(() => {
    async function fetchHadiths() {
      if (!bookSlug || !chapterNumber) return;

      if (skipInitialFetchRef.current) {
        skipInitialFetchRef.current = false;
        return;
      }

      try {
        setLoading(true);

        if (hadithNumber && !isSearching) {
          const data = await searchHadithByNumber(hadithNumber, bookSlug);

          if (data.hadiths && data.hadiths.data.length > 0) {
            setHadiths(data.hadiths.data);
            setTotalPages(1);
            setTotalHadiths(1);
          }
        } else {
          const data = await getChapterHadiths(
            bookSlug,
            chapterNumber,
            currentPage,
            itemsPerPage,
          );

          if (data.hadiths) {
            setHadiths(data.hadiths.data);
            setTotalPages(data.hadiths.last_page);
            setTotalHadiths(data.hadiths.total);
          }
        }

        setError(null);
      } catch (err) {
        setError("Failed to load hadiths");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (!isSearching) {
      void fetchHadiths();
    }
  }, [
    bookSlug,
    chapterNumber,
    currentPage,
    itemsPerPage,
    isSearching,
    hadithNumber,
  ]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearch = useCallback(async () => {
    const rawQuery = searchQuery.trim();
    if (!rawQuery) {
      setIsSearching(false);
      setCurrentPage(1);
      return;
    }

    try {
      setCurrentPage(1);
      setLoading(true);
      setIsSearching(true);

      const numericQuery = toEnglishNumber(rawQuery);
      const isNumberSearch = /^\d+$/.test(numericQuery);

      let data: PaginatedResponse<Hadith>;
      if (isNumberSearch) {
        data = await searchHadithByNumber(numericQuery, bookSlug);
      } else {
        // The upstream hadith API does the actual matching, so only remove
        // diacritics and unify alef/hamza forms here; more aggressive
        // normalization (ta marbuta, alef maqsura) could break its search.
        const term = removeDiacritics(rawQuery);
        const hasArabic = /[\u0600-\u06FF]/.test(term);
        const language = hasArabic ? "ar" : "en";

        data = await searchHadiths(term, language, bookSlug, 1, itemsPerPage);
      }

      if (data.hadiths) {
        setHadiths(data.hadiths.data);
        setTotalPages(data.hadiths.last_page);
        setTotalHadiths(data.hadiths.total);
      }

      setError(null);
    } catch (err) {
      setError("Search failed. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, bookSlug, itemsPerPage]);

  // Match the live-search behavior of the other shared search bars instead of
  // requiring the old submit button. `handleSearch` changes identity whenever
  // the query changes, so this effect restarts the debounce on each keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      void handleSearch();
    }, 350);

    return () => clearTimeout(timer);
  }, [handleSearch]);

  const clearSearch = () => {
    setSearchQuery("");
    setIsSearching(false);
    setCurrentPage(1);
  };

  const clearHadithFilter = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("hadith");
    window.history.replaceState({}, "", url);
    setCurrentPage(1);
    window.location.reload();
  };

  const isFavorite = (hadithNumber: string, bookSlug: string) => {
    return favoriteHadiths.some(
      (h) => h.numberEn === parseInt(hadithNumber) && h.bookId === bookSlug,
    );
  };

  const toggleFavorite = (hadith: Hadith) => {
    const hadithNumber = parseInt(hadith.hadithNumber);

    if (isFavorite(hadith.hadithNumber, bookSlug)) {
      removeFavoriteHadith(hadithNumber, bookSlug);
    } else {
      addFavoriteHadith({
        text: hadith.hadithArabic,
        textEn: hadith.hadithEnglish,
        narratorEn: hadith.englishNarrator,
        status: hadith.status,
        nameAr: hadith.bookName || null,
        nameEn: hadith.bookName || null,
        numberAr: hadith.hadithNumber,
        numberEn: hadithNumber,
        bookId: bookSlug,
        chapterId: hadith.chapterId || null,
      });
    }
  };

  return {
    hadiths,
    loading,
    error,
    currentPage,
    totalPages,
    totalHadiths,
    searchQuery,
    isSearching,
    showingSingleHadith,
    hadithNumber,
    setSearchQuery,
    handlePageChange,
    handleSearch,
    clearSearch,
    clearHadithFilter,
    isFavorite,
    toggleFavorite,
  };
}
