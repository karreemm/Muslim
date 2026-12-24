"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchSurahByNumber, Surah } from "@/lib/services/listenQuran/GetSurah";
import { getCachedAudioBlobUrl } from "@/lib/offline/audio";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";

export function useSurahData(surahNumber: number, reciterId: string) {
  const { isOnline } = useOffline();
  const { hasReadSurahAudio } = useOfflineAudio();
  const offlineDownloaded =
    !isOnline && hasReadSurahAudio(surahNumber, reciterId);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const revokeBlobs = useCallback((urls: string[]) => {
    for (const url of urls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked URLs.
      }
    }
  }, []);

  const releaseCurrentBlobs = useCallback(() => {
    if (blobUrlsRef.current.length === 0) return;
    revokeBlobs(blobUrlsRef.current);
    blobUrlsRef.current = [];
  }, [revokeBlobs]);

  const loadData = useCallback(
    async (isCancelled: () => boolean) => {
      setLoading(true);
      setError(null);
      const createdBlobUrls: string[] = [];
      try {
        const fetchedSurah = await fetchSurahByNumber(
          surahNumber,
          reciterId,
        );
        if (!fetchedSurah) {
          revokeBlobs(createdBlobUrls);
          if (!isCancelled()) {
            setSurah(null);
            setError(
              "No surah found for the given number and reciterId.",
            );
          }
          return;
        }

        let resolvedSurah = fetchedSurah;
        if (offlineDownloaded) {
          const ayahs = await Promise.all(
            fetchedSurah.ayahs.map(async (ayah) => {
              const blobUrl = await getCachedAudioBlobUrl(ayah.audio);
              if (!blobUrl) return ayah;
              createdBlobUrls.push(blobUrl);
              return { ...ayah, audio: blobUrl };
            }),
          );
          resolvedSurah = { ...fetchedSurah, ayahs };
        }

        if (isCancelled()) {
          revokeBlobs(createdBlobUrls);
          return;
        }
        releaseCurrentBlobs();
        blobUrlsRef.current = createdBlobUrls;
        setSurah(resolvedSurah);
      } catch (loadError) {
        console.error("Error fetching Surah:", loadError);
        revokeBlobs(createdBlobUrls);
        if (!isCancelled()) {
          setError("Failed to fetch surah data");
          setSurah(null);
        }
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [offlineDownloaded, reciterId, releaseCurrentBlobs, revokeBlobs, surahNumber],
  );

  useEffect(() => {
    let cancelled = false;
    if (surahNumber && reciterId) {
      void loadData(() => cancelled);
    } else {
      setLoading(false);
    }
    return () => {
      cancelled = true;
      releaseCurrentBlobs();
    };
  }, [loadData, reciterId, releaseCurrentBlobs, surahNumber]);

  const refetch = useCallback(() => {
    if (surahNumber && reciterId) {
      void loadData(() => false);
    }
  }, [loadData, reciterId, surahNumber]);

  return {
    surah,
    loading,
    error,
    refetch,
  };
}
