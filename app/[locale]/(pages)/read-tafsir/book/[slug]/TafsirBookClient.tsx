"use client";

import { useState } from "react";
import Link from "@/components/i18n/LocalizedLink";
import SearchNavbar from "@/components/search/SearchNavbar";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { surahNames } from "@/constants/quranData";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { matchesSearchTokens } from "@/utils/helpers";

interface TafsirBookClientProps {
  bookSlug: string;
  bookName: string;
  bookAuthor: string;
}

export default function TafsirBookClient({
  bookSlug,
  bookName,
  bookAuthor,
}: TafsirBookClientProps) {
  const { language } = useLanguage() as { language: "ar" | "en" };
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const isArabic = language === "ar";

  const filteredSurahs = surahNames.filter((surah) =>
    matchesSearchTokens(`${surah.number} ${surah.ar} ${surah.en}`, searchQuery),
  );

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: t("tafsir.book.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <PageHeader title={bookName} subtitle={bookAuthor} />

        {searchQuery ? (
          <p className="mb-6 text-center text-sm text-muted-foreground">
            {t("tafsir.book.surahsFound", { count: filteredSurahs.length })}
          </p>
        ) : null}

        {filteredSurahs.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <p className="text-lg">{t("common.noResults")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSurahs.map((surah) => (
              <Link
                key={surah.number}
                href={`/read-tafsir/book/${bookSlug}/surah/${surah.number}`}
                aria-label={
                  isArabic
                    ? `${surah.number}. ${surah.ar}`
                    : `${surah.number}. ${surah.ar} - ${surah.en}`
                }
                className="group relative overflow-hidden surface-card p-5 transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 backdrop-blur-sm"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/50 text-lg font-bold text-foreground transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                      {surah.number}
                    </div>

                    <div
                      className={
                        language === "en" ? "flex flex-col items-start text-left" : ""
                      }
                    >
                      <h3 className="type-card leading-tight transition-colors group-hover:text-primary">
                        <SurahNameGlyph
                          surahNumber={surah.number}
                          className={
                            language === "en"
                              ? "-ml-2 type-card-glyph"
                              : "type-card-glyph"
                          }
                        />
                      </h3>
                      {language === "en" ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {surah.en}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xl font-bold text-primary/80 transition-colors group-hover:text-primary sm:text-2xl">
                      {surah.ayahs}
                    </span>
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      {t("common.ayahs")}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </PageShell>
    </>
  );
}
