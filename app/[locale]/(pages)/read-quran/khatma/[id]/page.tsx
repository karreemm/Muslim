"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import KhatmaMultiPageRenderer from "../../components/khatma/KhatmaMultiPageRenderer";
import QuranReadingControls from "../../components/general/QuranReadingControls";
import ReadingProgressBar from "@/components/layout/navbar/ReadingProgressBar";
import { PageShell } from "@/components/ui/PageShell";
import { useLanguage } from "@/context/general/LanguageContext";
import { useKhatmat } from "@/context/features/KhatmatContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { useContainerFontSize } from "@/hooks/readQuran/useContainerFontSize";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";
import type { QuranSeekLocation } from "@/hooks/readQuran/useQuranSeek";
import {
  QURAN_TOTAL_PAGES,
  rowStartPage,
} from "@/lib/khatmat";
import { localizePath } from "@/lib/i18n";

const KHATMA_LISTEN_QUEUE = Array.from({ length: 114 }, (_, index) => index + 1);

export default function KhatmaReaderPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { getKhatma, isHydrated, advanceTo, saveAyah } = useKhatmat();
  const { index } = useQuranLayoutIndex();
  const { pagesPerView, setPagesPerView } = useQuranPagesPerView();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const quranContentRef = useRef<HTMLDivElement>(null);
  const { fontSize, lineHeight } = useContainerFontSize(quranContentRef);

  const khatma = id ? getKhatma(id) : undefined;

  const [currentPage, setCurrentPage] = useState<number | null>(null);
  const [lineProgress, setLineProgress] = useState<number | null>(null);
  const [resumeTarget, setResumeTarget] = useState<QuranSeekLocation | null>(
    null,
  );
  const [resumeSettled, setResumeSettled] = useState(false);
  const [layoutSwitchActive, setLayoutSwitchActive] = useState(false);
  const [resumeHold, setResumeHold] = useState(true);
  const [resumeStrict, setResumeStrict] = useState(false);

  const currentPageRef = useRef<number | null>(null);
  const lineProgressRef = useRef<number | null>(null);
  const capturedKhatmaIdRef = useRef<string | null>(null);
  const layoutSwitchTargetRef = useRef<number | null>(null);
  const layoutSeekSequenceRef = useRef(0);

  const effectivePagesPerView = isDesktop ? pagesPerView : 1;
  const pageFontSize =
    effectivePagesPerView === 2
      ? Math.max(8, Math.round(fontSize * 0.5))
      : fontSize;

  useEffect(() => {
    if (isHydrated && id && !khatma) {
      router.replace(localizePath(language, "/khatmat"));
    }
  }, [isHydrated, id, khatma, language, router]);

  useEffect(() => {
    if (!khatma || capturedKhatmaIdRef.current === khatma.id) return;
    capturedKhatmaIdRef.current = khatma.id;
    setResumeHold(true);
    setResumeStrict(false);

    if (khatma.anchor) {
      setResumeTarget({
        page: khatma.anchor.page,
        surahNumber: khatma.anchor.surahNumber,
        ayahNumber: khatma.anchor.ayahNumber,
        key: `khatma:${khatma.id}:${khatma.anchor.surahNumber}:${khatma.anchor.ayahNumber}`,
      });
      return;
    }

    setResumeTarget({
      page: khatma.page,
      key: `khatma:${khatma.id}:page:${khatma.page}`,
    });
  }, [khatma]);

  const pageNumbers = useMemo(() => {
    const pageCount = index?.pageCount ?? QURAN_TOTAL_PAGES;
    return Array.from({ length: pageCount }, (_, position) => position + 1);
  }, [index?.pageCount]);

  const resumePage = resumeTarget?.page ?? null;
  const resumeRowStart = useMemo(() => {
    if (resumePage === null) return null;
    return effectivePagesPerView === 2
      ? rowStartPage(resumePage, 2)
      : resumePage;
  }, [resumePage, effectivePagesPerView]);

  const resumePending = !isHydrated || !index || !resumeTarget;

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    lineProgressRef.current = lineProgress;
  }, [lineProgress]);

  const handleActivePageChange = useCallback((page: number) => {
    if (layoutSwitchTargetRef.current !== null) return;
    currentPageRef.current = page;
    setCurrentPage(page);
  }, []);

  const handleLineProgressChange = useCallback((progress: number | null) => {
    lineProgressRef.current = progress;
    setLineProgress(progress);
  }, []);

  const handleResumeSettled = useCallback(() => {
    const layoutTarget = layoutSwitchTargetRef.current;
    const target = layoutTarget ?? resumeTarget?.page ?? null;
    if (target !== null) {
      currentPageRef.current = target;
      setCurrentPage(target);
    }
    if (layoutTarget !== null) layoutSwitchTargetRef.current = null;
    setLayoutSwitchActive(false);
    setResumeSettled(true);
  }, [resumeTarget?.page]);

  useEffect(() => {
    if (!resumeSettled || !khatma || layoutSwitchActive) return;
    const page = currentPage ?? currentPageRef.current ?? resumePage;
    if (page === null) return;

    const percent =
      lineProgress ?? lineProgressRef.current ?? khatma.percent;
    const roundedPercent = Math.round(percent);
    const row = rowStartPage(page, effectivePagesPerView);

    if (row > khatma.page || roundedPercent > khatma.percent) {
      advanceTo(khatma.id, page, percent, effectivePagesPerView);
    }
  }, [
    currentPage,
    lineProgress,
    resumeSettled,
    khatma,
    resumePage,
    effectivePagesPerView,
    advanceTo,
    layoutSwitchActive,
  ]);

  const handlePagesPerViewChange = useCallback(
    (value: 1 | 2) => {
      // The active-page tracker can lag behind a programmatic seek, so use the
      // furthest known position (last seek target or tracked page).
      const page = Math.max(
        resumeTarget?.page ?? 0,
        currentPageRef.current ?? 0,
        resumePage ?? 0,
        khatma?.page ?? 1,
      );
      const target = rowStartPage(page, 2);
      layoutSwitchTargetRef.current = target;
      layoutSeekSequenceRef.current += 1;
      setLayoutSwitchActive(true);
      setResumeSettled(false);
      setResumeHold(false);
      setResumeStrict(true);
      setResumeTarget({
        page: target,
        key: `layout:${target}:${layoutSeekSequenceRef.current}`,
      });
      setPagesPerView(value);
    },
    [khatma?.page, resumePage, resumeTarget?.page, setPagesPerView],
  );

  const handleSaveToKhatma = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      if (!khatma || !index) return;
      const page = index.verseToPages[`${surahNumber}:${ayahNumber}`]?.[0];
      if (!page) return;

      saveAyah(
        khatma.id,
        { page, surahNumber, ayahNumber },
        lineProgressRef.current ?? khatma.percent,
        effectivePagesPerView,
      );
    },
    [khatma, index, saveAyah, effectivePagesPerView],
  );

  const savedAyah = khatma?.anchor
    ? {
        surahNumber: khatma.anchor.surahNumber,
        ayahNumber: khatma.anchor.ayahNumber,
      }
    : null;

  const title = khatma
    ? language === "ar"
      ? khatma.nameAr
      : khatma.nameEn
    : t("khatmat.title");

  return (
    <>
      <ReadingProgressBar
        totalPages={index?.pageCount ?? QURAN_TOTAL_PAGES}
        currentPage={currentPage ?? resumePage ?? 1}
        startPage={1}
        lineProgress={lineProgress}
      />

      <PageShell
        width="full"
        flush
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <QuranReadingControls
          language={language}
          title={title}
          previousLabel={t("common.previous")}
          nextLabel={t("common.next")}
          pagesPerView={pageNumbers.length > 1 ? pagesPerView : undefined}
          onPagesPerViewChange={
            pageNumbers.length > 1 ? handlePagesPerViewChange : undefined
          }
          onePageLabel={t("readQuran.onePage")}
          twoPagesLabel={t("readQuran.twoPages")}
          mode="khatma"
          pageNumbers={pageNumbers}
          currentPage={currentPage ?? resumePage ?? 1}
          playVariant="primary"
        />

        <div
          ref={quranContentRef}
          className={`mx-auto mt-8 ${
            effectivePagesPerView === 2
              ? "w-[calc(100%_-_2rem)] max-w-7xl"
              : "w-[92%] max-w-4xl"
          }`}
        >
          {khatma ? (
            <KhatmaMultiPageRenderer
              pageNumbers={pageNumbers}
              pagesPerView={effectivePagesPerView}
              fontSize={pageFontSize}
              lineHeight={lineHeight}
              resumeTarget={resumeTarget}
              resumePending={resumePending}
              resumeHold={resumeHold}
              resumeStrict={resumeStrict}
              resumeRowStart={resumeRowStart}
              onActivePageChange={handleActivePageChange}
              onLineProgressChange={handleLineProgressChange}
              onResumeSettled={handleResumeSettled}
              onSaveToKhatma={handleSaveToKhatma}
              savedAyah={savedAyah}
              listenQueue={KHATMA_LISTEN_QUEUE}
            />
          ) : (
            <div className="py-24 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </div>
          )}
        </div>
      </PageShell>
    </>
  );
}
