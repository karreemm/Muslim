"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  clearStoredAudioCache,
  downloadListenSurahAudio,
  downloadReadSurahAudio,
  offlineAudioEntryId,
  readOfflineAudioManifest,
  removeStoredAudioEntry,
  writeOfflineAudioManifest,
  type OfflineAudioEntry,
  type OfflineAudioMode,
  type OfflineAudioProgress,
  type OfflineListenTrackInput,
} from "@/lib/offline/audio";
import { AUDIO_OFFLINE_CACHE } from "@/lib/offline/constants";
import {
  enableOfflineMode,
  reconcileOfflineModeAfterRemoval,
} from "@/lib/offline/serviceWorker";

export interface OfflineAudioDownloadState {
  status: "downloading" | "error";
  completed: number;
  total: number;
  bytes: number;
  error?: string;
}

interface OfflineAudioContextValue {
  entries: OfflineAudioEntry[];
  entriesLoaded: boolean;
  downloads: Record<string, OfflineAudioDownloadState>;
  isAudioDownloaded: (
    mode: OfflineAudioMode,
    sourceId: string,
    surah: number,
  ) => boolean;
  hasReadSurahAudio: (surah: number, reciterId?: string) => boolean;
  getReadReciterIds: (surah: number) => string[];
  resolveReadReciter: (surah: number, preferredId?: string) => string | null;
  hasListenSurahAudio: (surah: number, editionId?: string) => boolean;
  getListenEntries: (surah?: number) => OfflineAudioEntry[];
  startReadDownload: (reciterId: string, surahNumber: number) => void;
  startListenDownload: (track: OfflineListenTrackInput) => void;
  cancelDownload: (entryId: string) => void;
  removeAudioEntry: (entryId: string) => Promise<void>;
  removeAllAudio: () => Promise<void>;
}

const OfflineAudioContext = createContext<OfflineAudioContextValue | undefined>(
  undefined,
);

interface TaskRunnerOptions {
  signal: AbortSignal;
  onProgress: (progress: OfflineAudioProgress) => void;
}

export function OfflineAudioProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [entries, setEntries] = useState<OfflineAudioEntry[]>([]);
  const [entriesLoaded, setEntriesLoaded] = useState(false);
  const [downloads, setDownloads] = useState<
    Record<string, OfflineAudioDownloadState>
  >({});
  const entriesRef = useRef<OfflineAudioEntry[]>([]);
  const controllersRef = useRef(new Map<string, AbortController>());

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  useEffect(() => {
    let cancelled = false;
    const loaded = readOfflineAudioManifest();
    if (loaded.length === 0) {
      setEntries([]);
      setEntriesLoaded(true);
      return;
    }
    if (typeof caches === "undefined") {
      setEntries(loaded);
      setEntriesLoaded(true);
      return;
    }
    void caches
      .has(AUDIO_OFFLINE_CACHE)
      .then((hasCache) => {
        if (cancelled) return;
        if (!hasCache) {
          writeOfflineAudioManifest([]);
          setEntries([]);
        } else {
          setEntries(loaded);
        }
        setEntriesLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setEntries(loaded);
          setEntriesLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      for (const controller of controllersRef.current.values()) {
        controller.abort();
      }
      controllersRef.current.clear();
    },
    [],
  );

  const commitEntries = useCallback(
    (updater: (previous: OfflineAudioEntry[]) => OfflineAudioEntry[]) => {
      setEntries((previous) => {
        const next = updater(previous);
        entriesRef.current = next;
        writeOfflineAudioManifest(next);
        return next;
      });
    },
    [],
  );

  const startTask = useCallback(
    (
      id: string,
      runner: (options: TaskRunnerOptions) => Promise<OfflineAudioEntry>,
    ) => {
      if (
        entriesRef.current.some((entry) => entry.id === id) ||
        controllersRef.current.has(id)
      ) {
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(id, controller);
      setDownloads((previous) => ({
        ...previous,
        [id]: {
          status: "downloading",
          completed: 0,
          total: 0,
          bytes: 0,
        },
      }));

      const handleProgress = (progress: OfflineAudioProgress) => {
        setDownloads((previous) => {
          const current = previous[id];
          if (!current) return previous;
          return {
            ...previous,
            [id]: {
              ...current,
              status: "downloading",
              completed: progress.completed,
              total: progress.total,
              bytes: progress.bytes,
              error: undefined,
            },
          };
        });
      };

      void runner({ signal: controller.signal, onProgress: handleProgress })
        .then((entry) => {
          controllersRef.current.delete(id);
          commitEntries((previous) =>
            previous.some((item) => item.id === entry.id)
              ? previous.map((item) =>
                  item.id === entry.id ? entry : item,
                )
              : [...previous, entry],
          );
          setDownloads((previous) => {
            const next = { ...previous };
            delete next[id];
            return next;
          });
        })
        .catch((error: unknown) => {
          controllersRef.current.delete(id);
          if (
            controller.signal.aborted ||
            (error instanceof DOMException && error.name === "AbortError")
          ) {
            setDownloads((previous) => {
              const next = { ...previous };
              delete next[id];
              return next;
            });
            return;
          }
          setDownloads((previous) => ({
            ...previous,
            [id]: {
              status: "error",
              completed: previous[id]?.completed ?? 0,
              total: previous[id]?.total ?? 0,
              bytes: previous[id]?.bytes ?? 0,
              error: error instanceof Error ? error.message : "Download failed",
            },
          }));
        });
    },
    [commitEntries],
  );

  const cancelDownload = useCallback((entryId: string) => {
    controllersRef.current.get(entryId)?.abort();
    controllersRef.current.delete(entryId);
    setDownloads((previous) => {
      const next = { ...previous };
      delete next[entryId];
      return next;
    });
  }, []);

  const startReadDownload = useCallback(
    (reciterId: string, surahNumber: number) => {
      const id = offlineAudioEntryId("ayah", reciterId, surahNumber);
      startTask(id, async ({ signal, onProgress }) => {
        await enableOfflineMode({ feature: "read-audio", surahNumber });
        return downloadReadSurahAudio({
          reciterId,
          surahNumber,
          signal,
          onProgress,
        });
      });
    },
    [startTask],
  );

  const startListenDownload = useCallback(
    (track: OfflineListenTrackInput) => {
      const id = offlineAudioEntryId("surah", track.editionId, track.surah);
      startTask(id, async ({ signal, onProgress }) => {
        await enableOfflineMode({
          feature: "listen-audio",
          editionId: track.editionId,
          surahNumber: track.surah,
        });
        return downloadListenSurahAudio({ track, signal, onProgress });
      });
    },
    [startTask],
  );

  const removeAudioEntry = useCallback(
    async (entryId: string) => {
      cancelDownload(entryId);
      const entry = entriesRef.current.find((item) => item.id === entryId);
      if (entry) {
        const remaining = entriesRef.current.filter(
          (item) => item.id !== entryId,
        );
        await removeStoredAudioEntry(entry, remaining);
        commitEntries((previous) =>
          previous.filter((item) => item.id !== entryId),
        );
      }
      await reconcileOfflineModeAfterRemoval();
    },
    [cancelDownload, commitEntries],
  );

  const removeAllAudio = useCallback(async () => {
    for (const controller of controllersRef.current.values()) {
      controller.abort();
    }
    controllersRef.current.clear();
    setDownloads({});
    await clearStoredAudioCache();
    commitEntries(() => []);
    await reconcileOfflineModeAfterRemoval();
  }, [commitEntries]);

  const isAudioDownloaded = useCallback(
    (mode: OfflineAudioMode, sourceId: string, surah: number) =>
      entries.some(
        (entry) =>
          entry.mode === mode &&
          entry.sourceId === sourceId &&
          entry.surah === surah,
      ),
    [entries],
  );

  const hasReadSurahAudio = useCallback(
    (surah: number, reciterId?: string) =>
      entries.some(
        (entry) =>
          entry.mode === "ayah" &&
          entry.surah === surah &&
          (!reciterId || entry.sourceId === reciterId),
      ),
    [entries],
  );

  const getReadReciterIds = useCallback(
    (surah: number) =>
      Array.from(
        new Set(
          entries
            .filter((entry) => entry.mode === "ayah" && entry.surah === surah)
            .map((entry) => entry.sourceId),
        ),
      ),
    [entries],
  );

  const resolveReadReciter = useCallback(
    (surah: number, preferredId?: string) => {
      const ids = getReadReciterIds(surah);
      if (ids.length === 0) return null;
      return preferredId && ids.includes(preferredId) ? preferredId : ids[0];
    },
    [getReadReciterIds],
  );

  const hasListenSurahAudio = useCallback(
    (surah: number, editionId?: string) =>
      entries.some(
        (entry) =>
          entry.mode === "surah" &&
          entry.surah === surah &&
          (!editionId || entry.sourceId === editionId),
      ),
    [entries],
  );

  const getListenEntries = useCallback(
    (surah?: number) =>
      entries
        .filter(
          (entry) =>
            entry.mode === "surah" &&
            (surah === undefined || entry.surah === surah),
        )
        .sort(
          (a, b) =>
            a.surah - b.surah ||
            a.reciterNameEn.localeCompare(b.reciterNameEn),
        ),
    [entries],
  );

  const value = useMemo<OfflineAudioContextValue>(
    () => ({
      entries,
      entriesLoaded,
      downloads,
      isAudioDownloaded,
      hasReadSurahAudio,
      getReadReciterIds,
      resolveReadReciter,
      hasListenSurahAudio,
      getListenEntries,
      startReadDownload,
      startListenDownload,
      cancelDownload,
      removeAudioEntry,
      removeAllAudio,
    }),
    [
      entries,
      entriesLoaded,
      downloads,
      isAudioDownloaded,
      hasReadSurahAudio,
      getReadReciterIds,
      resolveReadReciter,
      hasListenSurahAudio,
      getListenEntries,
      startReadDownload,
      startListenDownload,
      cancelDownload,
      removeAudioEntry,
      removeAllAudio,
    ],
  );

  return (
    <OfflineAudioContext.Provider value={value}>
      {children}
    </OfflineAudioContext.Provider>
  );
}

export function useOfflineAudio(): OfflineAudioContextValue {
  const context = useContext(OfflineAudioContext);
  if (!context) {
    throw new Error("useOfflineAudio must be used within an OfflineAudioProvider");
  }
  return context;
}
