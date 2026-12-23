"use client";

import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import QuranPageRenderer from "../general/QuranPageRenderer";
import { QuranPageSlot } from "@/components/quran/QuranPageSlot";
import { useQuranPages } from "@/hooks/readQuran/useQuranPages";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranViewportAnchor } from "@/hooks/readQuran/useQuranViewportAnchor";
import { useActiveQuranPage } from "@/hooks/readQuran/useActiveQuranPage";
import { useQuranLineProgress } from "@/hooks/readQuran/useQuranLineProgress";
import { useListeningFocusLock } from "@/hooks/readQuran/useListeningFocusLock";
import { useQuranSeek } from "@/hooks/readQuran/useQuranSeek";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranFontPrefetch } from "@/hooks/readQuran/useQuranPageFont";
import { prefetchQuranPage } from "@/lib/quranLayout/client";
import type { JuzVerseRange } from "@/lib/quranLayout/types";
import { cn } from "@/components/ui/cn";
import type { QuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";

interface JuzMultiPageRendererProps {
  pageNumbers: number[];
  juzNumber: number;
  verseRanges: JuzVerseRange[];
  pagesPerView: QuranPagesPerView;
  fontSize: number;
  lineHeight: number;
  prependSurahHeaders?: { surahNumber: number }[];
  onActivePageChange?: (pageNumber: number) => void;
  onLineProgressChange?: (progress: number | null) => void;
}

const SCROLL_MARGIN_TOP =
  "calc(64px + var(--quran-reading-controls-height, 0px) + 1rem)";

const JuzMultiPageRenderer: React.FC<JuzMultiPageRendererProps> = memo(
  ({
    pageNumbers,
    juzNumber,
    verseRanges,
    pagesPerView,
    fontSize,
    lineHeight,
    prependSurahHeaders,
    onActivePageChange,
    onLineProgressChange,
  }) => {
    const { index } = useQuranLayoutIndex();
    const { sortedPageNumbers, seekTarget } = useQuranPages({
      pageNumbers,
    });
    const listeningFocus = useListeningFocusLock(sortedPageNumbers);
    // Juz pages have no ?ayah deep links, so audio seeks never cover the page.
    const seekSettled = useQuranSeek({
      target: seekTarget,
      hold: false,
      smooth: seekTarget?.smooth === true,
      alignToTop: seekTarget?.alignToTop === true,
    });
    const { requestHifzFromAyah } = useQuranAudio();
    const activeAudioAyah = listeningFocus.focusActive
      ? listeningFocus.activeAyahNumber
      : 0;
    const activeAudioPage =
      listeningFocus.focusActive && listeningFocus.activePage !== null
        ? listeningFocus.activePage
        : undefined;

    const pageMetaMap = useMemo(() => {
      return new Map((index?.pages ?? []).map((page) => [page.page, page]));
    }, [index]);

    const estimatePageHeight = useCallback(
      (pageNumber: number) => {
        const meta = pageMetaMap.get(pageNumber);
        const lineHeightPx = fontSize * lineHeight;
        const header = meta?.hasSurahName ? fontSize * 2.8 : 0;
        const basmala = meta?.hasBasmala ? fontSize * 3.6 : 0;
        const ayahLines = meta?.ayahLineCount ?? 15;
        const footer = fontSize * 1.4;
        const padding = 50;
        const cardMargin = 24;
        return Math.max(
          300,
          Math.round(
            header +
              basmala +
              ayahLines * (lineHeightPx + 8) +
              footer +
              padding +
              cardMargin,
          ),
        );
      },
      [fontSize, lineHeight, pageMetaMap],
    );

    const nextPageNumber = useMemo(() => {
      if (!seekTarget) return sortedPageNumbers[1];
      const targetIndex = sortedPageNumbers.indexOf(seekTarget.page);
      if (targetIndex === -1) return sortedPageNumbers[1];
      return sortedPageNumbers[targetIndex + 2] ?? sortedPageNumbers[targetIndex + 1];
    }, [seekTarget, sortedPageNumbers]);

    const previousPageNumber = useMemo(() => {
      if (!seekTarget) return undefined;
      const targetIndex = sortedPageNumbers.indexOf(seekTarget.page);
      return targetIndex > 0 ? sortedPageNumbers[targetIndex - 1] : undefined;
    }, [seekTarget, sortedPageNumbers]);

    useQuranFontPrefetch(nextPageNumber);
    useQuranFontPrefetch(previousPageNumber);
    useEffect(() => {
      prefetchQuranPage(nextPageNumber);
    }, [nextPageNumber]);
    useEffect(() => {
      prefetchQuranPage(previousPageNumber);
    }, [previousPageNumber]);

    const forcePages = useMemo(() => {
      if (!seekTarget) return new Set<number>();
      const targetIndex = sortedPageNumbers.indexOf(seekTarget.page);
      if (targetIndex === -1) return new Set<number>();

      if (seekTarget.smooth) {
        return new Set(
          [
            sortedPageNumbers[targetIndex - 2],
            sortedPageNumbers[targetIndex - 1],
            sortedPageNumbers[targetIndex],
            sortedPageNumbers[targetIndex + 1],
            sortedPageNumbers[targetIndex + 2],
          ].filter((page): page is number => page !== undefined),
        );
      }

      return new Set([seekTarget.page]);
    }, [seekTarget, sortedPageNumbers]);

    const useTwoColumns = pagesPerView === 2 && sortedPageNumbers.length > 1;

    const pageFilter = useMemo(
      () => ({ kind: "juz" as const, verseRanges }),
      [verseRanges],
    );

    const containerRef = useRef<HTMLDivElement>(null);
    const preferredAnchorId = seekTarget
      ? `ayah-${seekTarget.ayahNumber}-${seekTarget.surahNumber}`
      : undefined;
    useQuranViewportAnchor(containerRef, preferredAnchorId);

    useActiveQuranPage(sortedPageNumbers, onActivePageChange);

    const juzProgress = index?.juzs.find((juz) => juz.number === juzNumber);
    useQuranLineProgress({
      containerRef,
      startPage: juzProgress?.startPage,
      pageLineCounts: juzProgress?.pageLineCounts,
      totalLines: juzProgress?.lineCount,
      onProgressChange: onLineProgressChange,
    });

    return (
      <div
        ref={containerRef}
        dir="rtl"
        className={cn(
          "quran-pages-grid grid w-full gap-8",
          useTwoColumns ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1",
        )}
        style={{ overflowAnchor: "none" }}
      >
        {sortedPageNumbers.map((pageNumber) => (
          <QuranPageSlot
            key={pageNumber}
            pageNumber={pageNumber}
            estimatedHeight={estimatePageHeight(pageNumber)}
            scrollMarginTop={SCROLL_MARGIN_TOP}
            forceMount={forcePages.has(pageNumber)}
            suspendMount={!!seekTarget && !seekSettled}
          >
            <QuranPageRenderer
              fontSize={fontSize}
              lineHeight={lineHeight}
              pageNumber={pageNumber}
              filter={pageFilter}
              highlightedSurahNumber={0}
              highlightedAyahNumber={0}
              focusSurahNumber={
                listeningFocus.focusActive
                  ? listeningFocus.activeSurahNumber
                  : 0
              }
              focusAyahNumber={
                listeningFocus.focusActive
                  ? listeningFocus.activeAyahNumber
                  : 0
              }
              muteNonFocusAyahs={listeningFocus.focusActive}
              playingSurahNumber={
                listeningFocus.focusActive &&
                pageNumber === activeAudioPage
                  ? listeningFocus.activeSurahNumber
                  : 0
              }
              playingAyahNumber={
                listeningFocus.focusActive &&
                pageNumber === activeAudioPage
                  ? activeAudioAyah
                  : 0
              }
              onRequestHifz={requestHifzFromAyah}
              prependSurahHeaders={
                pageNumber === sortedPageNumbers[0] ? prependSurahHeaders : undefined
              }
            />
          </QuranPageSlot>
        ))}
      </div>
    );
  },
);

JuzMultiPageRenderer.displayName = "JuzMultiPageRenderer";

export default JuzMultiPageRenderer;
