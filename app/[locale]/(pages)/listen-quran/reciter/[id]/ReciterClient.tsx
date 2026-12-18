"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import SearchNavbar from "@/components/search/SearchNavbar";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import { surahNames } from "@/constants/quranData";
import { localizePath } from "@/lib/i18n";
import { matchesSearchTokens } from "@/utils/helpers";
import {
  availableSurahs,
  editionReciterName,
  findEdition,
  type Mp3QuranCatalog,
} from "@/lib/services/listenQuran/mp3quran";
import { useMp3QuranCatalog } from "@/lib/services/listenQuran/useMp3QuranCatalog";

export default function ListenReciterPage({
  id: idProp,
  initialCatalog,
}: {
  id?: string;
  initialCatalog?: Mp3QuranCatalog | null;
} = {}) {
  const params = useParams<{ id: string }>();
  const id = idProp ?? (typeof params.id === "string" ? params.id : "");
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const isArabic = language === "ar";

  const { catalog, loading, error } = useMp3QuranCatalog(initialCatalog);
  const edition = catalog ? findEdition(catalog, id) : undefined;
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!catalog || !edition) return;
    if (id !== edition.id) {
      router.replace(localizePath(language, `/listen-quran/reciter/${edition.id}`));
    }
  }, [catalog, edition, id, language, router]);

  const siblings = useMemo(() => {
    if (!catalog || !edition) return [];
    return catalog.editions.filter((item) => item.reciterId === edition.reciterId);
  }, [catalog, edition]);

  const rewayat = useMemo(
    () =>
      [...new Map(siblings.map((item) => [item.rewayaId, item])).values()].sort(
        (a, b) => a.rewayaId - b.rewayaId,
      ),
    [siblings],
  );

  const styles = useMemo(
    () => [...new Map(siblings.map((item) => [item.styleKey, item])).values()],
    [siblings],
  );

  const pickEdition = (rewayaId: number, styleKey: string) => {
    const candidate =
      siblings.find((item) => item.rewayaId === rewayaId && item.styleKey === styleKey) ??
      siblings.find((item) => item.rewayaId === rewayaId) ??
      siblings.find((item) => item.styleKey === styleKey);
    if (candidate) {
      router.replace(localizePath(language, `/listen-quran/reciter/${candidate.id}`));
    }
  };

  if (loading) {
    return (
      <PageShell>
        <p className="py-20 text-center text-sm text-muted-foreground">
          {t("listenQuran.catalog.loading")}
        </p>
      </PageShell>
    );
  }

  if (error || !edition) {
    return (
      <PageShell>
        <p className="py-20 text-center text-sm text-muted-foreground">
          {error
            ? t("listenQuran.catalog.error")
            : t("listenQuran.catalog.reciterNotFound")}
        </p>
        <div className="flex justify-center">
          <Link href="/listen-quran" className="text-sm font-medium text-primary">
            {t("listenQuran.catalog.backToReciters")}
          </Link>
        </div>
      </PageShell>
    );
  }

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

  const filters = [
    ...(rewayat.length > 1
      ? [
          {
            key: "rewaya",
            label: t("listenQuran.catalog.rewaya"),
            selectedLabel: rewaya,
            items: rewayat.map((item) => ({
              value: String(item.rewayaId),
              label: isArabic ? item.rewayaAr : item.rewayaEn,
            })),
            onSelect: (value: string) => pickEdition(Number(value), edition.styleKey),
          },
        ]
      : []),
    ...(styles.length > 1
      ? [
          {
            key: "style",
            label: t("listenQuran.catalog.style"),
            selectedLabel: style,
            items: styles.map((item) => ({
              value: item.styleKey,
              label: isArabic ? item.styleAr : item.styleEn,
            })),
            onSelect: (value: string) => pickEdition(edition.rewayaId, value),
          },
        ]
      : []),
  ];

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("listenQuran.sidebar.searchPlaceholder"),
        }}
        filters={filters}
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
