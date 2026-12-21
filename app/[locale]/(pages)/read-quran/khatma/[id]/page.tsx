"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import KhatmaMultiPageRenderer from "../../components/khatma/KhatmaMultiPageRenderer";
import QuranReadingControls from "../../components/general/QuranReadingControls";
import ReadingProgressBar from "@/components/layout/navbar/ReadingProgressBar";
import WirdCompletionToast from "@/components/khatmat/WirdCompletionToast";
import WirdInfoBar from "@/components/khatmat/WirdInfoBar";
import { PageShell } from "@/components/ui/PageShell";
import { useLanguage } from "@/context/general/LanguageContext";
import { useKhatmat } from "@/context/features/KhatmatContext";
import { useLocalDateKey } from "@/hooks/general/useLocalDateKey";
import { useTranslation } from "@/hooks/general/useTranslation";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { useContainerFontSize } from "@/hooks/readQuran/useContainerFontSize";
import { useAyahIntroHighlight } from "@/hooks/readQuran/useAyahIntroHighlight";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";
import { useQuranReadingPosition } from "@/hooks/readQuran/useQuranReadingPosition";
import type { QuranSeekLocation } from "@/hooks/readQuran/useQuranSeek";
import { QURAN_TOTAL_PAGES, rowStartPage } from "@/lib/khatmat";
import { localizePath } from "@/lib/i18n";
import {
  getPageStartPosition,
  getWirdDayStatus,
  getWirdResumePosition,
  normalizeAyahPosition,
} from "@/lib/wird/wird";
import type { AyahPosition } from "@/types/khatma";

const KHATMA_LISTEN_QUEUE = Array.from({ length: 114 }, (_, index) => index + 1);

function positionTargetKey(
  position: AyahPosition | null,
  fallbackPage: number,
): string {
  return position
    ? `${position.surahNumber}:${position.ayahNumber}:${position.page}`
    : `page:${fallbackPage}`;
}

export default function KhatmaReaderPage() {
  const params = useParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const todayKey = useLocalDateKey();
  const {
    getKhatma,
    isHydrated,
    advanceTo,
    saveAyah,
    recordReadingPosition,
    ensureWirdDay,
    completeWirdDay,
  } = useKhatmat();
  const { index } = useQuranLayoutIndex();
  const { pagesPerView, setPagesPerView } = useQuranPagesPerView();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const quranContentRef = useRef<HTMLDivElement>(null);
  const { fontSize, lineHeight } = useContainerFontSize(quranContentRef);

  const khatma = id ? getKhatma(id) : undefined;
  const khatmaId = khatma?.id;
  const wirdEnabled = Boolean(khatma?.wird?.enabled);

  const todayWird = useMemo(
    () =>
      khatma && todayKey ? getWirdDayStatus(khatma, todayKey) : null,
    [khatma, todayKey],
  );

  const hasTodayWirdRecord = Boolean(
    todayKey && khatma?.wird?.days?.[todayKey],
  );

  useEffect(() => {
    if (
      !khatmaId ||
      !todayKey ||
      !khatma?.wird?.enabled ||
      hasTodayWirdRecord
    ) {
      return;
    }
    ensureWirdDay(khatmaId, todayKey);
  }, [
    ensureWirdDay,
    hasTodayWirdRecord,
    khatmaId,
    khatma?.wird?.enabled,
    todayKey,
  ]);

  const [currentPage, setCurrentPage] = useState<number | null>(null);
  const [lineProgress, setLineProgress] = useState<number | null>(null);
  const [resumeTarget, setResumeTarget] = useState<QuranSeekLocation | null>(
    null,
  );
  const [resumeSettled, setResumeSettled] = useState(false);
  const [layoutSwitchActive, setLayoutSwitchActive] = useState(false);
  const [resumeHold, setResumeHold] = useState(true);
  const [resumeStrict, setResumeStrict] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  const currentPageRef = useRef<number | null>(null);
  const lineProgressRef = useRef<number | null>(null);
  const capturedTargetKeyRef = useRef<string | null>(null);
  const layoutSwitchTargetRef = useRef<number | null>(null);
  const layoutSeekSequenceRef = useRef(0);
  const toastShownKeyRef = useRef<string | null>(null);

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

  const targetPosition = useMemo<AyahPosition | null>(() => {
    if (!khatma) return null;
    if (khatma.wird?.enabled) {
      if (!todayKey) return null;
      const day = todayWird;
      if (!day) return normalizeAyahPosition(khatma.anchor);
      if (!day.completed) {
        return getWirdResumePosition(khatma, day) ?? day.start;
      }
      return normalizeAyahPosition(khatma.anchor) ?? day.end;
    }
    return normalizeAyahPosition(khatma.anchor);
  }, [khatma, todayKey, todayWird]);

  const captureKey = khatma
    ? khatma.wird?.enabled
      ? [
          khatma.id,
          todayKey ?? "",
          todayWird?.start.surahNumber ?? "",
          todayWird?.start.ayahNumber ?? "",
          todayWird?.end.surahNumber ?? "",
          todayWird?.end.ayahNumber ?? "",
        ].join(":")
      : `${khatma.id}:plain`
    : null;
  const {
    active: introActive,
    dismiss: dismissIntroHighlight,
  } = useAyahIntroHighlight({
    resetKey: khatma ? captureKey : null,
    ready: resumeSettled,
  });

  useEffect(() => {
    if (!khatma) return;
    if (khatma.wird?.enabled && !todayKey) return;
    const key = captureKey ?? "";
    if (!key || capturedTargetKeyRef.current === key) return;
    capturedTargetKeyRef.current = key;
    setResumeHold(true);
    setResumeStrict(false);

    if (targetPosition) {
      setResumeTarget({
        page: targetPosition.page,
        surahNumber: targetPosition.surahNumber,
        ayahNumber: targetPosition.ayahNumber,
        key: `khatma:${key}:${positionTargetKey(
          targetPosition,
          khatma.page,
        )}`,
      });
      return;
    }

    setResumeTarget({
      page: khatma.page,
      key: `khatma:${khatma.id}:page:${khatma.page}`,
    });
  }, [captureKey, khatma, targetPosition, todayKey]);

  const pageNumbers = useMemo(() => {
    const pageCount = index?.pageCount ?? QURAN_TOTAL_PAGES;
    return Array.from({ length: pageCount }, (_, position) => position + 1);
  }, [index?.pageCount]);

  const resumePage = resumeTarget?.page ?? null;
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
      dismissIntroHighlight();
      setResumeTarget({
        page: target,
        key: `layout:${target}:${layoutSeekSequenceRef.current}`,
      });
      setPagesPerView(value);
    },
    [
      dismissIntroHighlight,
      khatma?.page,
      resumePage,
      resumeTarget?.page,
      setPagesPerView,
    ],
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
        todayKey ?? undefined,
      );
    },
    [khatma, index, saveAyah, effectivePagesPerView, todayKey],
  );

  const handlePositionChange = useCallback(
    (position: AyahPosition) => {
      if (!khatmaId || !todayKey) return;
      recordReadingPosition(khatmaId, position, todayKey);
    },
    [khatmaId, recordReadingPosition, todayKey],
  );

  const handleEndPassed = useCallback(() => {
    if (!khatmaId || !todayKey) return;
    const key = `${khatmaId}:${todayKey}`;
    if (toastShownKeyRef.current === key) return;
    toastShownKeyRef.current = key;
    completeWirdDay(khatmaId, todayKey);
    setToastOpen(true);
  }, [completeWirdDay, khatmaId, todayKey]);

  const activeDestination = todayWird && !todayWird.completed
    ? todayWird.end
    : null;

  const { getLastPosition } = useQuranReadingPosition({
    enabled: Boolean(khatma) && resumeSettled && !layoutSwitchActive,
    endPosition: activeDestination,
    onPositionChange: handlePositionChange,
    onEndPassed: handleEndPassed,
  });

  const plainAnchor = khatma
    ? (normalizeAyahPosition(khatma.anchor) ??
      getPageStartPosition(khatma.page))
    : null;
  const focusPosition = khatma?.wird?.enabled
    ? targetPosition
    : plainAnchor;
  const focusAyah = focusPosition
    ? {
        surahNumber: focusPosition.surahNumber,
        ayahNumber: focusPosition.ayahNumber,
      }
    : null;
  const destinationAyah = activeDestination
    ? {
        surahNumber: activeDestination.surahNumber,
        ayahNumber: activeDestination.ayahNumber,
      }
    : null;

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

  const handleToastBackHome = useCallback(() => {
    const position = getLastPosition();
    if (khatmaId && todayKey && position) {
      recordReadingPosition(khatmaId, position, todayKey);
    }
    setToastOpen(false);
    router.push(localizePath(language, "/"));
  }, [
    getLastPosition,
    khatmaId,
    language,
    recordReadingPosition,
    router,
    todayKey,
  ]);

  const handleToastContinue = useCallback(() => {
    setToastOpen(false);
  }, []);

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
          wirdRow={
            wirdEnabled ? <WirdInfoBar status={todayWird} /> : undefined
          }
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
              focusAyah={introActive ? focusAyah : null}
              destinationAyah={destinationAyah}
              muteNonFocusAyahs={introActive && Boolean(focusAyah)}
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

      <WirdCompletionToast
        open={toastOpen}
        onBackHome={handleToastBackHome}
        onContinueReading={handleToastContinue}
      />
    </>
  );
}
