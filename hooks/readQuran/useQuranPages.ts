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
  const latestAudioRef = useRef({
    surahNumber: audioSurahNumber,
    ayahIndex: activeAyahIndex,
  });

  useEffect(() => {
    latestAudioRef.current = {
      surahNumber: audioSurahNumber,
      ayahIndex: activeAyahIndex,
    };
  }, [audioSurahNumber, activeAyahIndex]);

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

    if (!index || !isPlayerVisible) return;

    // Seeking the progress bar updates the player's ayah in the same event
    // that fires the trigger. Wait one tick so the context publishes the new
    // ayah before the reader decides where to scroll.
    const timer = window.setTimeout(() => {
      const latest = latestAudioRef.current;
      if (!latest.surahNumber || latest.ayahIndex === undefined) return;

      const ayahNumber = latest.ayahIndex + 1;
      const page =
        index.verseToPages[`${latest.surahNumber}:${ayahNumber}`]?.[0];
      if (!page) return;

      setSeekTarget({
        page,
        surahNumber: latest.surahNumber,
        ayahNumber,
        key: `audio:${latest.surahNumber}:${ayahNumber}:${page}:${scrollToAyahTrigger}`,
      });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [scrollToAyahTrigger, index, isPlayerVisible]);

  return {
    sortedPageNumbers,
    highlightedPage: queryTarget?.page ?? audioPage,
    queryTarget,
    seekTarget,
  };
};
