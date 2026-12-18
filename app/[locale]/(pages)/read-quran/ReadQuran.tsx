"use client";

import { useLanguage } from "../../../../context/general/LanguageContext";
import Link from "@/components/i18n/LocalizedLink";
import { surahNames, juzNames } from "../../../../constants/quranData";
import QuranNavbar from "./components/general/QuranNavbar";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { useState } from "react";
import { useTranslation } from "@/hooks/general/useTranslation";
import { matchesSearchTokens } from "@/utils/helpers";

export default function ReadQuran() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<string>("Surahs");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const filteredSurahs = surahNames.filter((surah) =>
    matchesSearchTokens(`${surah.number} ${surah.ar} ${surah.en}`, searchTerm),
  );

  const filteredJuzs = juzNames.filter((juz) =>
    matchesSearchTokens(`${juz.number} ${juz.name.ar} ${juz.name.en}`, searchTerm),
  );

  return (
    <>
      <QuranNavbar
        onTabChange={(tabName) => setActiveTab(tabName)}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
      />

      <PageShell>
        <PageHeader
          title={t("readQuran.title")}
          subtitle={t("readQuran.subtitle")}
          quote={<RouteQuote quote={ROUTE_QUOTES.quran} />}
        />
        <div className="mb-6 text-sm text-muted-foreground">
          {activeTab === "Surahs"
            ? t("readQuran.surahsCount", { count: filteredSurahs.length })
            : t("readQuran.juzsCount", { count: filteredJuzs.length })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeTab === "Surahs"
            ? filteredSurahs.map((surah) => (
                <Link
                  key={surah.number}
                  href={`/read-quran/surah/${surah.number}`}
                  aria-label={
                    language === "ar"
                      ? `${surah.number}. ${surah.ar}`
                      : `${surah.number}. ${surah.ar} - ${surah.en}`
                  }
                  className="group relative overflow-hidden surface-card p-5 
                    transition-all duration-500 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10 
                    hover:border-primary/30 backdrop-blur-sm"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/50 text-foreground font-bold text-lg
                        transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110"
                      >
                        {surah.number}
                      </div>

                      <div
                        className={
                          language === "en" ? "flex flex-col items-start text-left" : ""
                        }
                      >
                        <h3 className="type-card leading-tight group-hover:text-primary transition-colors">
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
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {surah.en}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-xl font-bold text-primary/80 group-hover:text-primary transition-colors sm:text-2xl">
                        {surah.ayahs}
                      </span>
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">
                        {t("common.ayahs")}
                      </span>
                    </div>
                  </div>
                </Link>
              ))
            : filteredJuzs.map((juz) => (
                <Link
                  key={juz.number}
                  href={`/read-quran/juz/${juz.number}`}
                  className="group relative overflow-hidden surface-card p-5 
                    transition-all duration-500 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10 
                    hover:border-primary/30 backdrop-blur-sm"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary/50 text-foreground font-bold text-lg
                        transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110"
                      >
                        {juz.number}
                      </div>

                      <div>
                        <h3 className="type-card group-hover:text-primary transition-colors ">
                          {juz.name[language as keyof typeof juz.name]}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {juz.surahs} {t("common.surahs")}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
        </div>

        {activeTab === "Surahs" && filteredSurahs.length === 0 && (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-lg">{t("common.noResults")}</p>
          </div>
        )}
      </PageShell>
    </>
  );
}
