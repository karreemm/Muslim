"use client";

import { useMemo, useRef, useState } from "react";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useLanguage } from "@/context/general/LanguageContext";
import {
  useQuranNavigation,
  useQuranPagesPerView,
  useQuranReaderLayout,
} from "@/hooks/readQuran";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import JuzMultiPageRenderer from "../../components/juz/JuzMultiPageRenderer";
import QuranReadingControls from "../../components/general/QuranReadingControls";
import ReadingProgressBar from "@/components/layout/navbar/ReadingProgressBar";
import { useContainerFontSize } from "@/hooks/readQuran/useContainerFontSize";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";

interface JuzData {
  number: number;
  name: {
    en: string;
    ar: string;
  };
  surahs: number;
  startPage: number;
}

export default function JuzPage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const navigation = useQuranNavigation("juz");
  const { playSurah } = useQuranAudio();
  const { index } = useQuranLayoutIndex();
  const quranContentRef = useRef<HTMLDivElement>(null);
  const { fontSize, lineHeight } = useContainerFontSize(quranContentRef);
  const { pagesPerView, setPagesPerView } = useQuranPagesPerView();

  const [currentPage, setCurrentPage] = useState<number | null>(null);
  const [lineProgress, setLineProgress] = useState<number | null>(0);

  const nextJuz = navigation.navigationData.next as JuzData | undefined;
  const prevJuz = navigation.navigationData.prev as JuzData | undefined;

  const juzIndex = useMemo(
    () => index?.juzs.find((entry) => entry.number === navigation.currentNumber),
    [index, navigation.currentNumber],
  );

  const pageNumbers = useMemo(() => {
    if (!juzIndex) return [];
    const pages: number[] = [];
    for (let page = juzIndex.startPage; page <= juzIndex.endPage; page += 1) {
      pages.push(page);
    }
    return pages;
  }, [juzIndex]);

  const { pageFontSize, handlePagesPerViewChange } = useQuranReaderLayout({
    pagesPerView,
    setPagesPerView,
    fontSize,
    currentPage,
    firstPage: pageNumbers[0],
    pageCount: pageNumbers.length,
  });

  const prependSurahHeaders = useMemo(() => {
    if (!index || !juzIndex) return undefined;
    const headers = index.surahs
      .filter(
        (surah) =>
          surah.headerPage < juzIndex.startPage &&
          surah.startPage >= juzIndex.startPage &&
          surah.startPage <= juzIndex.endPage,
      )
      .map((surah) => ({ surahNumber: surah.number }));
    return headers.length > 0 ? headers : undefined;
  }, [index, juzIndex]);

  const verseRanges = useMemo(
    () => juzIndex?.verseRanges ?? [],
    [juzIndex],
  );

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
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-accent/5 blur-3xl" />
        }
      >
        <QuranReadingControls
          language={language}
          title={t("readQuran.juzWithNumber", { number: navigation.currentNumber || "" })}
          playLabel={t("readQuran.listen")}
          playDisabled={!juzIndex}
          onPlay={() => {
            if (!juzIndex || juzIndex.surahs.length === 0) return;
            playSurah(juzIndex.surahs[0], undefined, juzIndex.surahs);
          }}
          previousLabel={t("common.previous")}
          nextLabel={t("common.next")}
          pagesPerView={pageNumbers.length > 1 ? pagesPerView : undefined}
          onPagesPerViewChange={
            pageNumbers.length > 1 ? handlePagesPerViewChange : undefined
          }
          onePageLabel={t("readQuran.onePage")}
          twoPagesLabel={t("readQuran.twoPages")}
          mode="juz"
          pageNumbers={pageNumbers}
          currentPage={currentPage ?? pageNumbers[0]}
          juzNumber={navigation.currentNumber}
          previous={
            navigation.hasPrev && prevJuz
              ? {
                  href: `/read-quran/juz/${prevJuz.number}`,
                  title: prevJuz.name[language as keyof typeof prevJuz.name],
                }
              : undefined
          }
          next={
            navigation.hasNext && nextJuz
              ? {
                  href: `/read-quran/juz/${nextJuz.number}`,
                  title: nextJuz.name[language as keyof typeof nextJuz.name],
                }
              : undefined
          }
          playVariant="primary"
        />

        <div
          ref={quranContentRef}
          className={`mx-auto mt-8 ${
            pagesPerView === 2 && pageNumbers.length > 1
              ? "w-[calc(100%_-_2rem)] max-w-7xl"
              : "w-[92%] max-w-4xl"
          }`}
        >
          <JuzMultiPageRenderer
            pageNumbers={pageNumbers}
            juzNumber={navigation.currentNumber}
            verseRanges={verseRanges}
            pagesPerView={pagesPerView}
            fontSize={pageFontSize}
            lineHeight={lineHeight}
            prependSurahHeaders={prependSurahHeaders}
            onActivePageChange={setCurrentPage}
            onLineProgressChange={setLineProgress}
          />
        </div>
      </PageShell>
    </>
  );
}
