"use client";

import { useParams } from "next/navigation";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { hadithBooks } from "@/constants/hadithData";
import { useBookChapters } from "@/hooks/readHadith/useBookChapters";
import Pagination from "@/components/general/Pagination";
import { useTranslation } from "@/hooks/general/useTranslation";
import { ChapterCardSkeleton } from "../../components/ChapterCardSkeleton";

import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { IconArrowRight, IconBook2, IconListNumbers } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import SearchNavbar from "@/components/search/SearchNavbar";

export default function BookChaptersPage() {
  const params = useParams();
  const bookSlug = params.slug as string;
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
  } = useBookChapters(bookSlug, 20);

  const book = hadithBooks.find((b) => b.slug === bookSlug);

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
        title={language === "en" ? book?.name_en : book?.name_ar}
        subtitle={t("hadith.book.chaptersOf", {
          book: (language === "en" ? book?.name_en : book?.name_ar) ?? "",
        })}
        quote={<RouteQuote quote={ROUTE_QUOTES.hadithBook} />}
      />

      {searchQuery && !loading && (
        <p className="mb-6 text-sm text-muted-foreground text-center">
          {t("hadith.book.chaptersFound", { count: chapters.length })}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <ChapterCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-20 text-destructive text-xl">
          {t("hadith.book.error")}
        </div>
      ) : (
        <>
          {chapters.length === 0 ? (
            <div className="text-center py-20">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted text-muted-foreground mb-4">
                <AppIcon icon={IconListNumbers} className="text-2xl" />
              </div>
              <p className="text-xl text-muted-foreground">
                {t("hadith.book.noChaptersFound")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {chapters.map((chapter) => (
                <Link
                  key={chapter.id}
                  href={`/read-hadith/book/${bookSlug}/chapter/${chapter.chapterNumber}`}
                  className="group relative overflow-hidden surface-card p-5
                      transition-all duration-500 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/10
                      hover:border-primary/30 backdrop-blur-sm"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  <div className="relative z-10 flex items-start gap-4">
                    <div
                      className="flex-shrink-0 w-12 h-12 rounded-xl bg-secondary/50 flex items-center justify-center
                        group-hover:bg-primary group-hover:text-primary-foreground font-bold text-lg transition-all duration-300"
                    >
                      {chapter.chapterNumber}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs text-muted-foreground mb-1 uppercase tracking-wider">
                        {t("hadith.book.chapterLabel")}
                      </h3>
                      <p className="text-base font-semibold text-foreground group-hover:text-primary transition-colors leading-relaxed line-clamp-3 ">
                        {language === "ar"
                          ? chapter.chapterArabic
                          : chapter.chapterEnglish}
                      </p>
                    </div>

                    <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0">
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
      </PageShell>
    </>
  );
}
