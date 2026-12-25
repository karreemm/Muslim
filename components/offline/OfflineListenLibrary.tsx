"use client";

import { useMemo, useState } from "react";

import { AppIcon } from "@/components/icons/AppIcon";
import SearchNavbar from "@/components/search/SearchNavbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLanguage } from "@/context/general/LanguageContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useListenAudio } from "@/context/features/ListenAudioContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { listenTrackFromEntry } from "@/lib/offline/audio";
import { matchesSearchTokens } from "@/utils/helpers";
import { IconHeadphones, IconPlayerPlay } from "@tabler/icons-react";

export default function OfflineListenLibrary() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { getListenEntries, entriesLoaded } = useOfflineAudio();
  const { playTrack } = useListenAudio();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");

  const listenEntries = useMemo(() => getListenEntries(), [getListenEntries]);
  const filteredEntries = useMemo(() => {
    if (!query.trim()) return listenEntries;
    return listenEntries.filter((entry) =>
      matchesSearchTokens(
        [
          entry.surahNameAr,
          entry.surahNameEn,
          entry.reciterNameAr,
          entry.reciterNameEn,
          entry.rewayaAr ?? "",
          entry.rewayaEn ?? "",
          entry.styleAr ?? "",
          entry.styleEn ?? "",
          String(entry.surah),
        ].join(" "),
        query,
      ),
    );
  }, [listenEntries, query]);

  const handlePlay = (entry: (typeof listenEntries)[number]) => {
    const track = listenTrackFromEntry(entry);
    if (track) playTrack(track, true);
  };

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("listenQuran.offlineSearchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell width="content" mark={false}>
        <div className="page-stack">
          <PageHeader
            title={t("listenQuran.offlineTitle")}
            subtitle={t("listenQuran.offlineSubtitle")}
            headingLevel={2}
          />

          {!entriesLoaded ? (
            <section
              className="section-stack"
              aria-busy="true"
              aria-label={t("common.loading")}
            >
              <h2 className="type-subsection">
                {t("listenQuran.offlineListenSection")}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="surface-card flex flex-col gap-4 p-4"
                  >
                    <div className="min-w-0">
                      <Skeleton className="h-6 w-2/3" />
                      <Skeleton className="mt-2 h-4 w-1/2" />
                      <Skeleton className="mt-2 h-3 w-1/3" />
                    </div>
                    <Skeleton className="mt-auto h-9 w-full rounded-xl" />
                  </div>
                ))}
              </div>
            </section>
          ) : listenEntries.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <AppIcon icon={IconHeadphones} className="text-xl" />
              </div>
              <p className="type-card mt-4">{t("listenQuran.offlineEmpty")}</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {t("listenQuran.offlineEmptyHint")}
              </p>
            </div>
          ) : (
            <section className="section-stack">
              <h2 className="type-subsection">
                {t("listenQuran.offlineListenSection")}
              </h2>

              {filteredEntries.length === 0 ? (
                <p className="surface-card px-4 py-8 text-center text-sm text-muted-foreground">
                  {t("listenQuran.noMatchingResults")}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredEntries.map((entry) => {
                    const surahName = isArabic
                      ? entry.surahNameAr
                      : entry.surahNameEn;
                    const reciterName = isArabic
                      ? entry.reciterNameAr
                      : entry.reciterNameEn;
                    const rewaya = isArabic ? entry.rewayaAr : entry.rewayaEn;
                    const style = isArabic ? entry.styleAr : entry.styleEn;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => handlePlay(entry)}
                        className="surface-card flex w-full flex-col gap-4 p-4 text-start transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="min-w-0">
                          <h3 className="type-card truncate">{surahName}</h3>
                          <p className="mt-1 truncate text-sm text-muted-foreground">
                            {reciterName}
                          </p>
                          {rewaya || style ? (
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {[rewaya, style ? `(${style})` : ""]
                                .filter(Boolean)
                                .join(" ")}
                            </p>
                          ) : null}
                        </div>
                        <span className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition-colors">
                          <AppIcon icon={IconPlayerPlay} className="text-sm" />
                          {t("listenQuran.offlinePlay")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </PageShell>
    </>
  );
}
