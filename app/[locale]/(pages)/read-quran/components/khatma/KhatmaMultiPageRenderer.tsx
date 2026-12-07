"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import QuranPageRenderer from "../general/QuranPageRenderer";
import { QuranPageSlot } from "@/components/quran/QuranPageSlot";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useActiveQuranPage } from "@/hooks/readQuran/useActiveQuranPage";
import { useQuranFontPrefetch } from "@/hooks/readQuran/useQuranPageFont";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useQuranLineProgress } from "@/hooks/readQuran/useQuranLineProgress";
import { useQuranPages } from "@/hooks/readQuran/useQuranPages";
import {
  useQuranSeek,
  type QuranSeekLocation,
} from "@/hooks/readQuran/useQuranSeek";
import type { QuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";
import type { QuranPageFilter } from "@/lib/quranLayout/types";
import { cn } from "@/components/ui/cn";

const SCROLL_MARGIN_TOP =
  "calc(64px + var(--quran-reading-controls-height, 0px) + 1rem)";

const ALL_PAGES_FILTER: QuranPageFilter = { kind: "all" };

interface KhatmaMultiPageRendererProps {
  pageNumbers: number[];
  pagesPerView: QuranPagesPerView;
  fontSize: number;
  lineHeight: number;
  resumeTarget: QuranSeekLocation | null;
  resumePending: boolean;
  resumeHold?: boolean;
  resumeStrict?: boolean;
  resumeRowStart: number | null;
  onActivePageChange?: (pageNumber: number) => void;
  onLineProgressChange?: (progress: number | null) => void;
  onResumeSettled?: () => void;
  onSaveToKhatma?: (surahNumber: number, ayahNumber: number) => void;
  savedAyah?: { surahNumber: number; ayahNumber: number } | null;
  listenQueue?: number[];
}

const KhatmaMultiPageRenderer: React.FC<KhatmaMultiPageRendererProps> = memo(
  ({
    pageNumbers,
    pagesPerView,
    fontSize,
    lineHeight,
    resumeTarget,
    resumePending,
    resumeHold = true,
    resumeStrict = false,
    resumeRowStart,
    onActivePageChange,
    onLineProgressChange,
    onResumeSettled,
    onSaveToKhatma,
    savedAyah,
    listenQueue,
  }) => {
    const { index } = useQuranLayoutIndex();
    const { sortedPageNumbers, seekTarget } = useQuranPages({
      pageNumbers,
      highlightedSurahNumber: 0,
      highlightedAyahNumber: 0,
    });

    const audioTarget =
      seekTarget?.key.startsWith("audio:") === true ? seekTarget : null;

    const resumeSettled = useQuranSeek({
      target: resumeTarget,
      pending: resumePending,
      hold: resumeHold,
      strict: resumeStrict,
    });
    useQuranSeek({
      target: audioTarget,
      hold: false,
      smooth: audioTarget?.smooth === true,
      alignToTop: audioTarget?.alignToTop === true,
    });

    const settledKeyRef = useRef<string | null>(null);
    const resumeKey = resumeTarget?.key ?? null;
    useEffect(() => {
      if (!resumeSettled || !resumeKey) return;
      if (settledKeyRef.current === resumeKey) return;
      settledKeyRef.current = resumeKey;
      onResumeSettled?.();
    }, [resumeSettled, resumeKey, onResumeSettled]);

    const [highlightActive, setHighlightActive] = useState(true);
    useEffect(() => {
      if (!resumeSettled || !highlightActive) return;

      const clearHighlight = () => setHighlightActive(false);
      window.addEventListener("scroll", clearHighlight, {
        once: true,
        passive: true,
      });
      window.addEventListener("wheel", clearHighlight, {
        once: true,
        passive: true,
      });
      window.addEventListener("touchstart", clearHighlight, {
        once: true,
        passive: true,
      });

      return () => {
        window.removeEventListener("scroll", clearHighlight);
        window.removeEventListener("wheel", clearHighlight);
        window.removeEventListener("touchstart", clearHighlight);
      };
    }, [resumeSettled, highlightActive]);

    const {
      surahNumber: audioSurahNumber,
      activeAyahIndex,
      isPlayerVisible,
      requestHifzFromAyah,
    } = useQuranAudio();
    const activeAudioAyah = isPlayerVisible ? activeAyahIndex + 1 : 0;
    const activeAudioPage =
      isPlayerVisible && audioSurahNumber
        ? index?.verseToPages[`${audioSurahNumber}:${activeAudioAyah}`]?.[0]
        : undefined;

    const pageMetaMap = useMemo(
      () => new Map((index?.pages ?? []).map((page) => [page.page, page])),
      [index],
    );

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

    const forcePages = useMemo(() => {
      const forced = new Set<number>();
      const addAround = (page: number | undefined) => {
        if (!page) return;
        const targetIndex = sortedPageNumbers.indexOf(page);
        if (targetIndex === -1) return;
        for (const offset of [-1, 0, 1]) {
          const candidate = sortedPageNumbers[targetIndex + offset];
          if (candidate !== undefined) forced.add(candidate);
        }
      };
      addAround(resumeTarget?.page);
      addAround(audioTarget?.page);
      return forced;
    }, [audioTarget?.page, resumeTarget?.page, sortedPageNumbers]);

    useQuranFontPrefetch(resumeTarget?.page);
    useQuranFontPrefetch(
      resumeTarget ? resumeTarget.page + 1 : undefined,
    );

    const useTwoColumns =
      pagesPerView === 2 && sortedPageNumbers.length > 1;

    const containerRef = useRef<HTMLDivElement>(null);

    useActiveQuranPage(sortedPageNumbers, onActivePageChange);

    const pageLineCounts = useMemo(
      () => index?.pages.map((page) => page.ayahLineCount) ?? [],
      [index],
    );
    const totalLines = useMemo(
      () => pageLineCounts.reduce((total, count) => total + count, 0),
      [pageLineCounts],
    );
    useQuranLineProgress({
      containerRef,
      startPage: 1,
      pageLineCounts,
      totalLines,
      onProgressChange: onLineProgressChange,
    });

    const isResumeTarget = (pageNumber: number) => {
      if (!highlightActive || resumeRowStart === null) return false;
      if (useTwoColumns) {
        return (
          pageNumber === resumeRowStart || pageNumber === resumeRowStart + 1
        );
      }
      return pageNumber === resumeRowStart;
    };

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
          >
            <QuranPageRenderer
              fontSize={fontSize}
              lineHeight={lineHeight}
              pageNumber={pageNumber}
              filter={ALL_PAGES_FILTER}
              highlightedSurahNumber={0}
              highlightedAyahNumber={0}
              playingSurahNumber={
                pageNumber === activeAudioPage ? audioSurahNumber ?? 0 : 0
              }
              playingAyahNumber={
                pageNumber === activeAudioPage ? activeAudioAyah : 0
              }
              onRequestHifz={requestHifzFromAyah}
              onSaveToKhatma={onSaveToKhatma}
              khatmaSavedAyah={savedAyah}
              khatmaListenQueue={listenQueue}
              isResumeTarget={isResumeTarget(pageNumber)}
            />
          </QuranPageSlot>
        ))}
      </div>
    );
  },
);

KhatmaMultiPageRenderer.displayName = "KhatmaMultiPageRenderer";

export default KhatmaMultiPageRenderer;
