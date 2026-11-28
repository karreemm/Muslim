"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import QuranPageRenderer from "../general/QuranPageRenderer";
import { QuranPageSlot } from "@/components/quran/QuranPageSlot";
import { useQuranPages } from "@/hooks/readQuran/useQuranPages";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranViewportAnchor } from "@/hooks/readQuran/useQuranViewportAnchor";
import { useActiveQuranPage } from "@/hooks/readQuran/useActiveQuranPage";
import { useQuranLineProgress } from "@/hooks/readQuran/useQuranLineProgress";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranFontPrefetch } from "@/hooks/readQuran/useQuranPageFont";
import { prefetchQuranPage } from "@/lib/quranLayout/client";
import type { JuzVerseRange } from "@/lib/quranLayout/types";

interface JuzMultiPageRendererProps {
  pageNumbers: number[];
  juzNumber: number;
  verseRanges: JuzVerseRange[];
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
    const [seekCompleted, setSeekCompleted] = useState(false);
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
      return new Set(
        [
          sortedPageNumbers[targetIndex - 1],
          sortedPageNumbers[targetIndex],
          sortedPageNumbers[targetIndex + 1],
        ].filter((page): page is number => page !== undefined),
      );
    }, [seekTarget, sortedPageNumbers]);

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

    useEffect(() => {
      setSeekCompleted(false);
    }, [seekTarget?.key]);

    useEffect(() => {
      if (!seekTarget) return;

      let cancelled = false;
      let retries = 0;
      const pageElement = document.getElementById(`page-${seekTarget.page}`);
      pageElement?.scrollIntoView({ behavior: "auto", block: "start" });

      const ayahId = `ayah-${seekTarget.ayahNumber}-${seekTarget.surahNumber}`;
      const tryScroll = () => {
        if (cancelled) return;
        const ayahElement = document.getElementById(ayahId);
        if (ayahElement) {
          ayahElement.scrollIntoView({ behavior: "auto", block: "center" });
          setSeekCompleted(true);
          return;
        }
        if (retries < 80) {
          retries += 1;
          setTimeout(tryScroll, 100);
        } else {
          setSeekCompleted(true);
        }
      };

      const timer = setTimeout(tryScroll, 120);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [seekTarget]);

    return (
      <div
        ref={containerRef}
        className="flex flex-col gap-8 w-full items-center"
        style={{ direction: "rtl", overflowAnchor: "none" }}
      >
        {sortedPageNumbers.map((pageNumber) => (
          <QuranPageSlot
            key={pageNumber}
            pageNumber={pageNumber}
            estimatedHeight={estimatePageHeight(pageNumber)}
            scrollMarginTop={SCROLL_MARGIN_TOP}
            forceMount={forcePages.has(pageNumber)}
            suspendMount={!!seekTarget && !seekCompleted}
          >
            <QuranPageRenderer
              fontSize={fontSize}
              lineHeight={lineHeight}
              pageNumber={pageNumber}
              filter={pageFilter}
              highlightedSurahNumber={0}
              highlightedAyahNumber={0}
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

JuzMultiPageRenderer.displayName = "JuzMultiPageRenderer";

export default JuzMultiPageRenderer;
