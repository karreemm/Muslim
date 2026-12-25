"use client";

import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useBookChapters } from "@/hooks/readHadith/useBookChapters";
import Pagination from "@/components/general/Pagination";
import { useTranslation } from "@/hooks/general/useTranslation";
import { ChapterCardSkeleton } from "../../components/ChapterCardSkeleton";

import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { IconArrowRight, IconListNumbers } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import SearchNavbar from "@/components/search/SearchNavbar";
import type { HadithChapter } from "@/types/hadith";

interface BookClientProps {
  bookSlug: string;
  bookNameEn: string;
  bookNameAr: string;
  initialChapters: HadithChapter[];
}

export default function BookChaptersPage({
  bookSlug,
  bookNameEn,
  bookNameAr,
  initialChapters,
}: BookClientProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    chapters,
    loading,
    error,
    currentPage,
    totalPages,
    searchQuery,
    handlePageChange,
    handleSearch,
  } = useBookChapters(bookSlug, 20, initialChapters);

  const bookName = language === "en" ? bookNameEn : bookNameAr;

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: searchQuery,
          onChange: handleSearch,
          placeholder: t("hadith.book.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <PageHeader
          title={bookName}
          subtitle={t("hadith.book.chaptersOf", { book: bookName })}
          quote={<RouteQuote quote={ROUTE_QUOTES.hadithBook} />}
        />

        {searchQuery && !loading && (
          <p className="mb-6 text-center text-sm text-muted-foreground">
            {t("hadith.book.chaptersFound", { count: chapters.length })}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <ChapterCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="py-20 text-center text-xl text-destructive">
            {t("hadith.book.error")}
          </div>
        ) : (
          <>
            {chapters.length === 0 ? (
              <div className="py-20 text-center">
                <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <AppIcon icon={IconListNumbers} className="text-2xl" />
                </div>
                <p className="text-xl text-muted-foreground">
                  {t("hadith.book.noChaptersFound")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {chapters.map((chapter) => (
                  <Link
                    key={chapter.id}
                    prefetch={false}
                    href={`/read-hadith/book/${bookSlug}/chapter/${chapter.chapterNumber}`}
                    className="group relative overflow-hidden surface-card p-5
                        transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10
                        backdrop-blur-sm"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                    <div className="relative z-10 flex items-start gap-4">
                      <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-secondary/50 text-lg font-bold transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                        {chapter.chapterNumber}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="mb-1 text-xs uppercase tracking-wider text-muted-foreground">
                          {t("hadith.book.chapterLabel")}
                        </h3>
                        <p className="line-clamp-3 text-base font-semibold leading-relaxed text-foreground transition-colors group-hover:text-primary">
                          {language === "ar"
                            ? chapter.chapterArabic
                            : chapter.chapterEnglish}
                        </p>
                      </div>

                      <div className="flex-shrink-0 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <AppIcon
                            icon={IconArrowRight}
                            className={`text-sm ${language === "ar" ? "rotate-180" : ""}`}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
          </>
        )}

        {/* Complete chapter index in server HTML so paginated chapters stay crawlable. */}
        <details
          className="mt-10 rounded-2xl border border-border/60 bg-card/60 p-5"
          data-all-chapters=""
        >
          <summary className="cursor-pointer select-none text-base font-semibold text-foreground transition-colors hover:text-primary">
            {t("hadith.book.allChapters")}
          </summary>
          <nav
            aria-label={t("hadith.book.allChapters")}
            className="mt-4 grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3"
          >
            {initialChapters.map((chapter) => (
              <Link
                key={chapter.chapterNumber}
                prefetch={false}
                href={`/read-hadith/book/${bookSlug}/chapter/${chapter.chapterNumber}`}
                className="flex items-start gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-primary"
              >
                <span className="shrink-0 font-semibold text-primary">
                  {chapter.chapterNumber}.
                </span>
                <span>
                  {language === "ar" ? chapter.chapterArabic : chapter.chapterEnglish}
                </span>
              </Link>
            ))}
          </nav>
        </details>
      </PageShell>
    </>
  );
}
