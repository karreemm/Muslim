"use client";

import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import QuranPageRenderer from "../general/QuranPageRenderer";
import { QuranPageSlot } from "@/components/quran/QuranPageSlot";
import { useQuranPages } from "@/hooks/readQuran/useQuranPages";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranViewportAnchor } from "@/hooks/readQuran/useQuranViewportAnchor";
import { useActiveQuranPage } from "@/hooks/readQuran/useActiveQuranPage";
import { useQuranLineProgress } from "@/hooks/readQuran/useQuranLineProgress";
import { useQuranSeek } from "@/hooks/readQuran/useQuranSeek";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranFontPrefetch } from "@/hooks/readQuran/useQuranPageFont";
import { prefetchQuranPage } from "@/lib/quranLayout/client";

interface QuranMultiPageRendererProps {
  pageNumbers: number[];
  surahNumber: number;
  fontSize: number;
  lineHeight: number;
  highlightedAyahNumber?: number;
  prependSurahHeaders?: { surahNumber: number }[];
  onActivePageChange?: (pageNumber: number) => void;
  onLineProgressChange?: (progress: number | null) => void;
}

const SCROLL_MARGIN_TOP =
  "calc(64px + var(--quran-reading-controls-height, 0px) + 1rem)";

const QuranMultiPageRenderer: React.FC<QuranMultiPageRendererProps> = memo(
  ({
    pageNumbers,
    surahNumber,
    fontSize,
    lineHeight,
    highlightedAyahNumber = 0,
    prependSurahHeaders,
    onActivePageChange,
    onLineProgressChange,
  }) => {
    const { index, loading: indexLoading } = useQuranLayoutIndex();
    const { sortedPageNumbers, highlightedPage, queryTarget, seekTarget } =
      useQuranPages({
        pageNumbers,
        highlightedSurahNumber: surahNumber,
        highlightedAyahNumber,
      });
    const effectiveSeekTarget =
      seekTarget?.key.startsWith("audio:")
        ? seekTarget
        : queryTarget ?? seekTarget;
    // Only deep links from saved ayahs (or other ?ayah= links) should cover
    // the reader. Audio-player seeks still align silently. Base this on the
    // query itself so the cover is held from the first render, before the
    // layout index finishes loading.
    const isAudioSeek = seekTarget?.key.startsWith("audio:") ?? false;
    const isQuerySeek = highlightedAyahNumber > 0 && !isAudioSeek;
    const seekSettled = useQuranSeek({
      target: effectiveSeekTarget,
      pending: highlightedAyahNumber > 0 && indexLoading && !isAudioSeek,
      hold: isQuerySeek,
    });
    const {
      surahNumber: audioSurahNumber,
      activeAyahIndex: audioAyahIndex,
      isPlayerVisible,
      requestHifzFromAyah,
    } = useQuranAudio();
    const activeAudioAyah = isPlayerVisible ? audioAyahIndex + 1 : 0;
    const activeAudioPage =
      isPlayerVisible && audioSurahNumber
        ? index?.verseToPages[`${audioSurahNumber}:${activeAudioAyah}`]?.[0]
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
      if (!effectiveSeekTarget) return sortedPageNumbers[1];
      const targetIndex = sortedPageNumbers.indexOf(effectiveSeekTarget.page);
      if (targetIndex === -1) return sortedPageNumbers[1];
      return sortedPageNumbers[targetIndex + 2] ?? sortedPageNumbers[targetIndex + 1];
    }, [effectiveSeekTarget, sortedPageNumbers]);

    const previousPageNumber = useMemo(() => {
      if (!effectiveSeekTarget) return undefined;
      const targetIndex = sortedPageNumbers.indexOf(effectiveSeekTarget.page);
      return targetIndex > 0 ? sortedPageNumbers[targetIndex - 1] : undefined;
    }, [effectiveSeekTarget, sortedPageNumbers]);

    useQuranFontPrefetch(nextPageNumber);
    useQuranFontPrefetch(previousPageNumber);
    useEffect(() => {
      prefetchQuranPage(nextPageNumber);
    }, [nextPageNumber]);
    useEffect(() => {
      prefetchQuranPage(previousPageNumber);
    }, [previousPageNumber]);

    const forcePages = useMemo(() => {
      if (!effectiveSeekTarget) return new Set<number>();
      const targetIndex = sortedPageNumbers.indexOf(effectiveSeekTarget.page);
      if (targetIndex === -1) return new Set<number>();
      // A far audio seek only needs the target page to render; mounting its
      // neighbours up front makes the jump block the player for much longer.
      if (isAudioSeek) return new Set([effectiveSeekTarget.page]);
      return new Set(
        [
          sortedPageNumbers[targetIndex - 1],
          sortedPageNumbers[targetIndex],
          sortedPageNumbers[targetIndex + 1],
        ].filter((page): page is number => page !== undefined),
      );
    }, [effectiveSeekTarget, sortedPageNumbers, isAudioSeek]);

    const pageFilter = useMemo(
      () => ({ kind: "surah" as const, surahNumber }),
      [surahNumber],
    );

    const containerRef = useRef<HTMLDivElement>(null);
    const preferredAnchorId = effectiveSeekTarget
      ? `ayah-${effectiveSeekTarget.ayahNumber}-${effectiveSeekTarget.surahNumber}`
      : undefined;
    useQuranViewportAnchor(containerRef, preferredAnchorId);

    useActiveQuranPage(sortedPageNumbers, onActivePageChange);

    const surahProgress = index?.surahs.find(
      (surah) => surah.number === surahNumber,
    );
    useQuranLineProgress({
      containerRef,
      startPage: surahProgress?.startPage,
      pageLineCounts: surahProgress?.pageLineCounts,
      totalLines: surahProgress?.lineCount,
      onProgressChange: onLineProgressChange,
    });

    return (
      <div
        ref={containerRef}
        className="flex flex-col gap-8 w-full items-center"
        style={{ overflowAnchor: "none" }}
      >
        {sortedPageNumbers.map((pageNumber) => (
          <QuranPageSlot
            key={pageNumber}
            pageNumber={pageNumber}
            estimatedHeight={estimatePageHeight(pageNumber)}
            scrollMarginTop={SCROLL_MARGIN_TOP}
            forceMount={forcePages.has(pageNumber)}
            suspendMount={isAudioSeek && !seekSettled}
          >
            <QuranPageRenderer
              fontSize={fontSize}
              lineHeight={lineHeight}
              pageNumber={pageNumber}
              filter={pageFilter}
              highlightedSurahNumber={surahNumber}
              highlightedAyahNumber={
                pageNumber === highlightedPage ? highlightedAyahNumber : 0
              }
              playingSurahNumber={
                pageNumber === activeAudioPage ? audioSurahNumber ?? 0 : 0
              }
              playingAyahNumber={
                pageNumber === activeAudioPage ? activeAudioAyah : 0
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

QuranMultiPageRenderer.displayName = "QuranMultiPageRenderer";

export default QuranMultiPageRenderer;
