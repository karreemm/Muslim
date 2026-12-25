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
import { useAyahIntroHighlight } from "@/hooks/readQuran/useAyahIntroHighlight";
import { useListeningFocusLock } from "@/hooks/readQuran/useListeningFocusLock";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranFontPrefetch } from "@/hooks/readQuran/useQuranPageFont";
import { prefetchQuranPage } from "@/lib/quranLayout/client";
import { cn } from "@/components/ui/cn";
import type { QuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";

interface QuranMultiPageRendererProps {
  pageNumbers: number[];
  surahNumber: number;
  pagesPerView: QuranPagesPerView;
  fontSize: number;
  lineHeight: number;
  highlightedAyahNumber?: number;
  prependSurahHeaders?: { surahNumber: number }[];
  onActivePageChange?: (pageNumber: number) => void;
  onLineProgressChange?: (progress: number | null) => void;
}

const SCROLL_MARGIN_TOP = "calc(64px + var(--quran-reading-controls-height, 0px) + 1rem)";

const QuranMultiPageRenderer: React.FC<QuranMultiPageRendererProps> = memo(
  ({
    pageNumbers,
    surahNumber,
    pagesPerView,
    fontSize,
    lineHeight,
    highlightedAyahNumber = 0,
    prependSurahHeaders,
    onActivePageChange,
    onLineProgressChange,
  }) => {
    const { index, loading: indexLoading } = useQuranLayoutIndex();
    const { sortedPageNumbers, queryTarget, seekTarget } = useQuranPages({
      pageNumbers,
      highlightedSurahNumber: surahNumber,
      highlightedAyahNumber,
    });
    const listeningFocus = useListeningFocusLock(sortedPageNumbers);
    const { requestHifzFromAyah, isPlayerVisible } = useQuranAudio();
    const isAudioSeek = seekTarget?.key.startsWith("audio:") ?? false;
    const querySeekKey = queryTarget?.key ?? null;
    const suppressedQueryKeyRef = useRef<string | null>(null);

    // Once playback drives the reader, an initial ?ayah= deep link must not
    // start holding the cover or seeking again when follow-lock is released.
    useEffect(() => {
      if (querySeekKey && (isPlayerVisible || isAudioSeek)) {
        suppressedQueryKeyRef.current = querySeekKey;
      }
    }, [isAudioSeek, isPlayerVisible, querySeekKey]);

    const querySuppressed =
      querySeekKey !== null && suppressedQueryKeyRef.current === querySeekKey;
    const queryFallbackActive = !isPlayerVisible && !isAudioSeek && !querySuppressed;
    const effectiveSeekTarget = isAudioSeek
      ? seekTarget
      : queryFallbackActive
        ? (queryTarget ?? seekTarget)
        : null;
    // Only deep links from saved ayahs (or other ?ayah= links) should cover
    // the reader. Audio-player seeks still align silently. Base this on the
    // query itself so the cover is held from the first render, before the
    // layout index finishes loading.
    const isQuerySeek = highlightedAyahNumber > 0 && !isAudioSeek && queryFallbackActive;
    const seekSettled = useQuranSeek({
      target: effectiveSeekTarget,
      pending:
        highlightedAyahNumber > 0 && indexLoading && !isAudioSeek && queryFallbackActive,
      hold: isQuerySeek,
      smooth: effectiveSeekTarget?.smooth === true,
      alignToTop: effectiveSeekTarget?.alignToTop === true,
    });
    const queryFocusKey =
      highlightedAyahNumber > 0 && queryTarget
        ? `${surahNumber}:${highlightedAyahNumber}:${queryTarget.page}`
        : null;
    const { active: introFocusActive } = useAyahIntroHighlight({
      resetKey: queryFocusKey,
      ready: seekSettled,
    });
    const queryFocusActive = introFocusActive && !listeningFocus.isListeningActive;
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
      // Smooth player seeks need the target row and the row above mounted so
      // their real heights are known; otherwise those pages mount after the
      // glide and shift the ayah under the header.
      if (isAudioSeek) {
        if (effectiveSeekTarget.smooth) {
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
        return new Set([effectiveSeekTarget.page]);
      }
      return new Set(
        [
          sortedPageNumbers[targetIndex - 1],
          sortedPageNumbers[targetIndex],
          sortedPageNumbers[targetIndex + 1],
        ].filter((page): page is number => page !== undefined),
      );
    }, [effectiveSeekTarget, sortedPageNumbers, isAudioSeek]);

    const useTwoColumns = pagesPerView === 2 && sortedPageNumbers.length > 1;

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

    const surahProgress = index?.surahs.find((surah) => surah.number === surahNumber);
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
            suspendMount={isAudioSeek && !seekSettled}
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
                  : queryFocusActive
                    ? surahNumber
                    : 0
              }
              focusAyahNumber={
                listeningFocus.focusActive
                  ? listeningFocus.activeAyahNumber
                  : queryFocusActive
                    ? highlightedAyahNumber
                    : 0
              }
              muteNonFocusAyahs={listeningFocus.focusActive || queryFocusActive}
              playingSurahNumber={
                listeningFocus.focusActive && pageNumber === activeAudioPage
                  ? listeningFocus.activeSurahNumber
                  : 0
              }
              playingAyahNumber={
                listeningFocus.focusActive && pageNumber === activeAudioPage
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

QuranMultiPageRenderer.displayName = "QuranMultiPageRenderer";

export default QuranMultiPageRenderer;
