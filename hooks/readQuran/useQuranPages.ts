"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useQuranLayoutIndex } from "./useQuranLayoutIndex";

export interface QuranSeekTarget {
  page: number;
  surahNumber: number;
  ayahNumber: number;
  key: string;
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
    if (!index || !isPlayerVisible || !audioSurahNumber || activeAyahIndex === undefined) {
      return null;
    }
    return index.verseToPages[`${audioSurahNumber}:${activeAyahIndex + 1}`]?.[0] ?? null;
  }, [index, isPlayerVisible, audioSurahNumber, activeAyahIndex]);

  useEffect(() => {
    if (queryTarget) setSeekTarget(queryTarget);
  }, [queryTarget]);

  useEffect(() => {
    if (scrollToAyahTrigger === lastTriggerRef.current) return;
    lastTriggerRef.current = scrollToAyahTrigger;

    if (
      !index ||
      !isPlayerVisible ||
      !audioSurahNumber ||
      activeAyahIndex === undefined
    ) {
      return;
    }

    const page = index.verseToPages[`${audioSurahNumber}:${activeAyahIndex + 1}`]?.[0];
    if (!page) return;

    setSeekTarget({
      page,
      surahNumber: audioSurahNumber,
      ayahNumber: activeAyahIndex + 1,
      key: `audio:${audioSurahNumber}:${activeAyahIndex + 1}:${page}:${scrollToAyahTrigger}`,
    });
  }, [
    scrollToAyahTrigger,
    index,
    isPlayerVisible,
    audioSurahNumber,
    activeAyahIndex,
  ]);

  return {
    sortedPageNumbers,
    highlightedPage: queryTarget?.page ?? audioPage,
    queryTarget,
    seekTarget,
  };
};
