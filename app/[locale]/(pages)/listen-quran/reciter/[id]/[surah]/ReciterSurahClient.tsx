"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Sidebar from "../../../components/Sidebar";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useFavoriteSurahActions } from "@/hooks/listenQuran";
import { useListenAudio } from "@/context/features/ListenAudioContext";
import ShareModal from "@/components/modals/ShareModal";
import { PageShell } from "@/components/ui/PageShell";
import { surahNames } from "@/constants/quranData";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import {
  availableSurahs,
  editionReciterName,
  findEdition,
  surahAudioUrl,
  type Mp3QuranCatalog,
} from "@/lib/services/listenQuran/mp3quran";
import { useMp3QuranCatalog } from "@/lib/services/listenQuran/useMp3QuranCatalog";
import {
  IconChevronLeft,
  IconChevronRight,
  IconHeart,
  IconHeartFilled,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

export default function ListenSurahPage({
  id: idProp,
  surahNumber: surahNumberProp,
  initialCatalog,
}: {
  id?: string;
  surahNumber?: number;
  initialCatalog?: Mp3QuranCatalog | null;
} = {}) {
  const params = useParams<{ id: string; surah: string }>();
  const id = idProp ?? (typeof params.id === "string" ? params.id : "");
  const surahNumber =
    surahNumberProp ??
    Number.parseInt(typeof params.surah === "string" ? params.surah : "", 10);
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const isArabic = language === "ar";

  const { catalog, loading, error } = useMp3QuranCatalog(initialCatalog);
  const edition = catalog ? findEdition(catalog, id) : undefined;
  const { playTrack } = useListenAudio();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);

  const surahs = edition ? availableSurahs(edition) : [];
  const isAvailable = surahs.includes(surahNumber);
  const meta = surahNames[surahNumber - 1];
  const position = surahs.indexOf(surahNumber);
  const previousSurah = position > 0 ? surahs[position - 1] : null;
  const nextSurah =
    position >= 0 && position < surahs.length - 1 ? surahs[position + 1] : null;

  const reciterNameAr = edition ? editionReciterName(edition, "ar") : "";
  const reciterNameEn = edition ? editionReciterName(edition, "en") : "";

  const { isFavorite, toggleFavorite } = useFavoriteSurahActions(
    Number.isInteger(surahNumber) ? surahNumber : 0,
    edition?.id ?? "",
    meta?.en ?? null,
    meta?.ar ?? null,
    reciterNameEn,
    reciterNameAr,
  );

  useEffect(() => {
    if (!catalog || !edition) return;
    if (!isAvailable) {
      router.replace(localizePath(language, `/listen-quran/reciter/${edition.id}`));
      return;
    }
    if (!meta) return;

    playTrack(
      {
        editionId: edition.id,
        surah: surahNumber,
        url: surahAudioUrl(edition, surahNumber),
        reciterNameAr,
        reciterNameEn,
        rewayaAr: edition.rewayaAr,
        rewayaEn: edition.rewayaEn,
        styleAr: edition.styleAr,
        styleEn: edition.styleEn,
        surahNameAr: meta.ar,
        surahNameEn: meta.en,
        durationSeconds: edition.durationOverrides?.[String(surahNumber)],
      },
      true,
    );
  }, [
    catalog,
    edition,
    isAvailable,
    language,
    meta,
    playTrack,
    router,
    surahNumber,
    reciterNameAr,
    reciterNameEn,
  ]);

  const goToSurah = (target: number) => {
    if (!edition) return;
    router.push(localizePath(language, `/listen-quran/reciter/${edition.id}/${target}`));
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

  if (error || !edition || !meta) {
    return (
      <PageShell>
        <p className="py-20 text-center text-sm text-muted-foreground">
          {error
            ? t("listenQuran.catalog.error")
            : t("listenQuran.catalog.surahNotAvailable")}
        </p>
      </PageShell>
    );
  }

  const rewaya = isArabic ? edition.rewayaAr : edition.rewayaEn;
  const style = isArabic ? edition.styleAr : edition.styleEn;
  const surahName = isArabic ? meta.ar : meta.en;
  const reciterName = isArabic ? reciterNameAr : reciterNameEn;

  return (
    <PageShell className="pb-0" width="full" flush>
      <div className="relative z-10 flex min-h-screen flex-1">
        <Sidebar
          onSurahSelect={goToSurah}
          selectedSurah={surahNumber}
          isExpanded={isSidebarExpanded}
          onToggle={setIsSidebarExpanded}
          availableSurahs={surahs}
        />

        <div
          className={`flex min-h-screen flex-1 flex-col transition-all duration-300 ${
            isSidebarExpanded ? (isArabic ? "pr-16 lg:pr-80" : "pl-16 lg:pl-80") : ""
          }`}
        >
          <div className="flex flex-1 flex-col items-center justify-center px-3 py-6 sm:px-6 sm:py-10">
            <div className="flex w-full max-w-4xl flex-col items-center gap-5 sm:gap-8">
              <div className="flex w-full items-center justify-center gap-4 sm:gap-8">
                <button
                  type="button"
                  onClick={() => previousSurah && goToSurah(previousSurah)}
                  disabled={!previousSurah}
                  className={`group flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition-all duration-300 sm:h-16 sm:w-16 sm:rounded-2xl ${
                    previousSurah
                      ? "border-border bg-card text-primary shadow-lg hover:-translate-y-1 hover:border-primary/30 hover:bg-primary/5 hover:shadow-xl"
                      : "cursor-not-allowed border-transparent bg-muted/50 text-muted-foreground opacity-50"
                  }`}
                  title={t("listenQuran.player.surahPrev")}
                >
                  <AppIcon
                    icon={isArabic ? IconChevronRight : IconChevronLeft}
                    className="text-base transition-transform group-hover:scale-110 sm:text-2xl"
                  />
                </button>

                <div className="surface-panel relative flex-1 overflow-hidden bg-card/80 px-4 py-5 text-center shadow-2xl shadow-primary/5 backdrop-blur-xl sm:rounded-3xl sm:p-8">
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/5" />

                  <div className="relative z-10">
                    <h1 className="type-page mb-1 sm:mb-2">
                      {t("readQuran.surahWithName", { name: surahName })}
                    </h1>

                    <div className="mt-2 flex items-center justify-center gap-2 text-muted-foreground sm:mt-4">
                      <p className="text-sm sm:text-base md:text-lg">
                        {t("listenQuran.player.reciterTitle", { name: reciterName })}
                      </p>
                    </div>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {rewaya} <span className="font-semibold">({style})</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => nextSurah && goToSurah(nextSurah)}
                  disabled={!nextSurah}
                  className={`group flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition-all duration-300 sm:h-16 sm:w-16 sm:rounded-2xl ${
                    nextSurah
                      ? "border-border bg-card text-primary shadow-lg hover:-translate-y-1 hover:border-primary/30 hover:bg-primary/5 hover:shadow-xl"
                      : "cursor-not-allowed border-transparent bg-muted/50 text-muted-foreground opacity-50"
                  }`}
                  title={t("listenQuran.player.surahNext")}
                >
                  <AppIcon
                    icon={isArabic ? IconChevronLeft : IconChevronRight}
                    className="text-base transition-transform group-hover:scale-110 sm:text-2xl"
                  />
                </button>
              </div>

              <div className="flex w-full items-center justify-center gap-2 sm:gap-4">
                <button
                  type="button"
                  onClick={toggleFavorite}
                  className={`group flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-300 sm:gap-3 sm:rounded-2xl sm:px-6 sm:py-3 sm:text-base ${
                    isFavorite
                      ? "border border-destructive/20 bg-destructive/10 text-destructive hover:bg-destructive/20"
                      : "border border-border/50 bg-card text-foreground hover:border-destructive/30 hover:bg-destructive/5"
                  }`}
                >
                  <AppIcon
                    icon={isFavorite ? IconHeartFilled : IconHeart}
                    className={`text-base transition-transform group-hover:scale-110 sm:text-xl ${
                      !isFavorite ? "group-hover:text-destructive" : ""
                    }`}
                  />
                  <span className="hidden whitespace-nowrap md:inline-block">
                    {isFavorite
                      ? t("listenQuran.surahPlayer.saved")
                      : t("listenQuran.surahPlayer.loveIt")}
                  </span>
                </button>

                <ShareModal
                  size="xl"
                  url={`${SITE_URL}${localizePath(
                    language,
                    `/listen-quran/reciter/${edition.id}/${surahNumber}`,
                  )}`}
                />
              </div>
            </div>
          </div>

          <div className="h-[calc(7rem+var(--bottom-nav-height))] shrink-0" />
        </div>
      </div>
    </PageShell>
  );
}
