"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useLanguage } from "@/context/general/LanguageContext";
import {
  useQuranNavigation,
  useQuranPagesPerView,
  useQuranReaderLayout,
} from "@/hooks/readQuran";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import QuranMultiPageRenderer from "../../components/surah/QuranMultiPageRenderer";
import QuranReadingControls from "../../components/general/QuranReadingControls";
import ReadingProgressBar from "@/components/layout/navbar/ReadingProgressBar";
import { useContainerFontSize } from "@/hooks/readQuran/useContainerFontSize";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";

interface SurahData {
  number: number;
  en: string;
  ar: string;
  arTashkeel: string;
  ayahs: number;
  startPage: number;
  endPage: number;
}

export default function SurahPage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const navigation = useQuranNavigation("surah");
  const searchParams = useSearchParams();
  const { playSurah } = useQuranAudio();
  const { index } = useQuranLayoutIndex();
  const quranContentRef = useRef<HTMLDivElement>(null);
  const { fontSize, lineHeight } = useContainerFontSize(quranContentRef);
  const { pagesPerView, setPagesPerView } = useQuranPagesPerView();

  const [currentPage, setCurrentPage] = useState<number | null>(null);
  const [lineProgress, setLineProgress] = useState<number | null>(0);

  const currentSurah = navigation.navigationData.current as SurahData | undefined;
  const nextSurah = navigation.navigationData.next as SurahData | undefined;
  const prevSurah = navigation.navigationData.prev as SurahData | undefined;
  const highlightedAyahNumber = Number.parseInt(searchParams.get("ayah") || "0", 10);

  const surahIndex = useMemo(
    () => index?.surahs.find((entry) => entry.number === navigation.currentNumber),
    [index, navigation.currentNumber],
  );

  const pageNumbers = useMemo(() => {
    if (!surahIndex) return [];
    const pages: number[] = [];
    for (let page = surahIndex.startPage; page <= surahIndex.endPage; page += 1) {
      pages.push(page);
    }
    return pages;
  }, [surahIndex]);

  const { pageFontSize, handlePagesPerViewChange } = useQuranReaderLayout({
    pagesPerView,
    setPagesPerView,
    fontSize,
    currentPage,
    firstPage: pageNumbers[0],
    pageCount: pageNumbers.length,
  });

  const prependSurahHeaders = useMemo(() => {
    if (!surahIndex || surahIndex.headerPage >= surahIndex.startPage) return undefined;
    return [{ surahNumber: surahIndex.number }];
  }, [surahIndex]);

  return (
    <>
      <ReadingProgressBar
        totalPages={pageNumbers.length || undefined}
        currentPage={currentPage ?? pageNumbers[0]}
        startPage={pageNumbers[0]}
        lineProgress={lineProgress}
      />

      <PageShell
        width="full"
        flush
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        {currentSurah && (
          <QuranReadingControls
            language={language}
            title={currentSurah[language as keyof SurahData]?.toString() ?? ""}
            playLabel={t("readQuran.listenSurah")}
            playDisabled={!surahIndex}
            onPlay={() => playSurah(currentSurah.number)}
            previousLabel={t("common.previous")}
            nextLabel={t("common.next")}
            pagesPerView={pageNumbers.length > 1 ? pagesPerView : undefined}
            onPagesPerViewChange={
              pageNumbers.length > 1 ? handlePagesPerViewChange : undefined
            }
            onePageLabel={t("readQuran.onePage")}
            twoPagesLabel={t("readQuran.twoPages")}
            mode="surah"
            pageNumbers={pageNumbers}
            currentPage={currentPage ?? pageNumbers[0]}
            surahNumber={navigation.currentNumber}
            previous={
              navigation.hasPrev && prevSurah
                ? {
                    href: `/read-quran/surah/${prevSurah.number}`,
                    title: prevSurah[language as keyof SurahData]?.toString() ?? "",
                    popoverId: "popover-prev",
                  }
                : undefined
            }
            next={
              navigation.hasNext && nextSurah
                ? {
                    href: `/read-quran/surah/${nextSurah.number}`,
                    title: nextSurah[language as keyof SurahData]?.toString() ?? "",
                    popoverId: "popover-next",
                  }
                : undefined
            }
            playVariant="primary"
          />
        )}

        {/* Quran Content */}
        <div
          ref={quranContentRef}
          className={`mx-auto mt-8 ${
            pagesPerView === 2 && pageNumbers.length > 1
              ? "w-[calc(100%_-_2rem)] max-w-7xl"
              : "w-[92%] max-w-4xl"
          }`}
        >
          <QuranMultiPageRenderer
            pageNumbers={pageNumbers}
            surahNumber={navigation.currentNumber || currentSurah?.number || 0}
            pagesPerView={pagesPerView}
            fontSize={pageFontSize}
            lineHeight={lineHeight}
            highlightedAyahNumber={highlightedAyahNumber}
            prependSurahHeaders={prependSurahHeaders}
            onActivePageChange={setCurrentPage}
            onLineProgressChange={setLineProgress}
          />
        </div>
      </PageShell>
    </>
  );
}
