"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranLayoutIndex } from "./useQuranLayoutIndex";

export interface QuranSeekTarget {
  page: number;
  surahNumber: number;
  ayahNumber: number;
  key: string;
  smooth?: boolean;
  alignToTop?: boolean;
}

interface UseQuranPagesOptions {
  pageNumbers: number[];
  highlightedSurahNumber?: number;
  highlightedAyahNumber?: number;
}

export const useQuranPages = ({
  pageNumbers,
  highlightedSurahNumber = 0,
  highlightedAyahNumber = 0,
}: UseQuranPagesOptions) => {
  const { index } = useQuranLayoutIndex();
  const {
    activeAyahIndex,
    surahNumber: audioSurahNumber,
    isPlayerVisible,
    scrollToAyahTrigger,
    scrollToAyahIndex,
    scrollToAyahSmooth,
    scrollToAyahAlignToTop,
  } = useQuranAudio();
  const [seekTarget, setSeekTarget] = useState<QuranSeekTarget | null>(null);
  const lastTriggerRef = useRef(scrollToAyahTrigger);

  const sortedPageNumbers = useMemo(
    () => Array.from(new Set(pageNumbers)).sort((a, b) => a - b),
    [pageNumbers],
  );

  const queryTarget = useMemo<QuranSeekTarget | null>(() => {
    if (!index || highlightedSurahNumber <= 0 || highlightedAyahNumber <= 0) {
      return null;
    }
    const page =
      index.verseToPages[`${highlightedSurahNumber}:${highlightedAyahNumber}`]?.[0];
    if (!page) return null;
    return {
      page,
      surahNumber: highlightedSurahNumber,
      ayahNumber: highlightedAyahNumber,
      key: `query:${highlightedSurahNumber}:${highlightedAyahNumber}:${page}`,
    };
  }, [index, highlightedSurahNumber, highlightedAyahNumber]);

  const audioPage = useMemo(() => {
    if (
      !index ||
      !isPlayerVisible ||
      !audioSurahNumber ||
      activeAyahIndex === undefined
    ) {
      return null;
    }
    return index.verseToPages[`${audioSurahNumber}:${activeAyahIndex + 1}`]?.[0] ?? null;
  }, [index, isPlayerVisible, audioSurahNumber, activeAyahIndex]);

  useEffect(() => {
    if (queryTarget) setSeekTarget(queryTarget);
  }, [queryTarget]);

  useEffect(() => {
    if (scrollToAyahTrigger === lastTriggerRef.current) return;
    if (!index || !isPlayerVisible) return;

    // The player passes the seek target explicitly. Falling back to the
    // published active ayah is only for callers that jump to the current ayah.
    const targetIndex = scrollToAyahIndex ?? activeAyahIndex;
    if (!audioSurahNumber || targetIndex === null || targetIndex === undefined) {
      return;
    }

    const ayahNumber = targetIndex + 1;
    const page = index.verseToPages[`${audioSurahNumber}:${ayahNumber}`]?.[0];
    if (!page) return;

    lastTriggerRef.current = scrollToAyahTrigger;
    setSeekTarget({
      page,
      surahNumber: audioSurahNumber,
      ayahNumber,
      key: `audio:${audioSurahNumber}:${ayahNumber}:${page}:${scrollToAyahTrigger}`,
      smooth: scrollToAyahSmooth,
      alignToTop: scrollToAyahAlignToTop,
    });
  }, [
    scrollToAyahTrigger,
    scrollToAyahIndex,
    scrollToAyahSmooth,
    scrollToAyahAlignToTop,
    activeAyahIndex,
    audioSurahNumber,
    index,
    isPlayerVisible,
  ]);

  return {
    sortedPageNumbers,
    highlightedPage: queryTarget?.page ?? audioPage,
    queryTarget,
    seekTarget,
  };
};
