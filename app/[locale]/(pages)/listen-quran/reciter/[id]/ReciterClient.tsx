"use client";

import { useState } from "react";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import SearchNavbar from "@/components/search/SearchNavbar";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import { surahNames } from "@/constants/quranData";
import { matchesSearchTokens } from "@/utils/helpers";
import {
  availableSurahs,
  editionReciterName,
  type ReciterEditionView,
} from "@/lib/services/listenQuran/mp3quran";

export default function ListenReciterPage({
  edition,
}: {
  edition: ReciterEditionView;
}) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");

  const surahs = availableSurahs(edition);
  const visibleSurahs = query.trim()
    ? surahs.filter((surahNumber) => {
        const meta = surahNames[surahNumber - 1];
        return matchesSearchTokens(
          `${surahNumber} ${meta?.ar ?? ""} ${meta?.en ?? ""}`,
          query,
        );
      })
    : surahs;

  const rewaya = isArabic ? edition.rewayaAr : edition.rewayaEn;
  const style = isArabic ? edition.styleAr : edition.styleEn;

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("listenQuran.sidebar.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell>
        <div className="page-stack">
          <PageHeader
            title={t("listenQuran.catalog.sheikh", {
              name: editionReciterName(edition, language),
            })}
            subtitle={
              <>
                {rewaya} <span className="font-semibold">({style})</span>
              </>
            }
          />

          <p className="text-sm text-muted-foreground">
            {edition.surahTotal >= 114
              ? t("listenQuran.catalog.completeMushaf")
              : t("listenQuran.catalog.surahCountShort", {
                  count: edition.surahTotal,
                })}
          </p>

          {visibleSurahs.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t("common.noResults")}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleSurahs.map((surahNumber) => {
              const meta = surahNames[surahNumber - 1];
              if (!meta) return null;
              return (
                <Link
                  key={surahNumber}
                  href={`/listen-quran/reciter/${edition.id}/${surahNumber}`}
                  className="group relative overflow-hidden surface-card p-5 transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/50 text-lg font-bold text-foreground transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                        {isArabic ? surahNumber : surahNumber}
                      </div>

                      <div
                        className={
                          language === "en" ? "flex flex-col items-start text-left" : ""
                        }
                      >
                        <h3 className="type-card leading-tight transition-colors group-hover:text-primary">
                          <SurahNameGlyph
                            surahNumber={surahNumber}
                            className={
                              language === "en"
                                ? "-ml-2 type-card-glyph"
                                : "type-card-glyph"
                            }
                          />
                        </h3>
                        {language === "en" ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {meta.en}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-xl font-bold text-primary/80 transition-colors group-hover:text-primary sm:text-2xl">
                        {meta.ayahs}
                      </span>
                      <span className="text-xs uppercase tracking-wider text-muted-foreground">
                        {t("common.ayahs")}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </PageShell>
    </>
  );
}
