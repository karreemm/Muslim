import { useMemo, useState } from "react";
import { HadithChapter } from "@/types/hadith";
import { matchesSearchTokens } from "@/utils/helpers";

export function useBookChapters(
  bookSlug: string,
  itemsPerPage: number = 20,
  initialChapters: HadithChapter[] = [],
) {
  const [allChapters] = useState<HadithChapter[]>(initialChapters);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return allChapters;
    return allChapters.filter((chapter) =>
      matchesSearchTokens(
        `${chapter.chapterArabic ?? ""} ${chapter.chapterEnglish ?? ""} ${
          chapter.chapterNumber ?? ""
        }`,
        searchQuery,
      ),
    );
  }, [allChapters, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const chapters = filtered.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };

  // `bookSlug` is kept for call-site symmetry and future client filtering.
  void bookSlug;

  return {
    chapters,
    loading: false,
    error: null as string | null,
    currentPage: safePage,
    totalPages,
    searchQuery,
    handlePageChange,
    handleSearch,
    clearSearch,
  };
}
