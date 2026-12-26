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

import { localAssetUrl } from "@/lib/assets";
import {
  OFFLINE_NAV_FLAG,
  QURAN_OFFLINE_CACHE,
  SEARCH_INDEX_CACHE,
  SEARCH_INDEX_URL,
  cachedPathForUrl,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
import {
  checkQuranDownloadStatus,
  getQuranOfflineCacheName,
  removeQuranDownloadCaches,
} from "@/lib/offline/quranDownload";
import {
  disableOfflineMode,
  enableOfflineMode,
  reconcileOfflineModeAfterRemoval,
} from "@/lib/offline/serviceWorker";
import { STORAGE_KEYS, readString, writeString } from "@/lib/storage";

export type OfflineDownloadState = "idle" | "downloading" | "paused" | "error";

interface OfflineProgress {
  completed: number;
  total: number;
}

interface OfflineContextValue {
  isOnline: boolean;
  statusReady: boolean;
  quranDownloaded: boolean;
  downloadState: OfflineDownloadState;
  progress: OfflineProgress;
  downloadError: string | null;
  bannerDismissed: boolean;
  startDownload: () => void;
  cancelDownload: () => void;
  removeQuranDownload: () => Promise<void>;
  clearOfflineCaches: () => Promise<void>;
  refreshQuranStatus: () => Promise<void>;
  refreshConnectionStatus: () => Promise<boolean>;
  dismissBanner: () => void;
  percent: number;
}

const OfflineContext = createContext<OfflineContextValue | undefined>(undefined);

const DOWNLOAD_CONCURRENCY = 6;
const HEALTH_CHECK_URL = "/api/health";
const EXTERNAL_HEALTH_CHECK_URL = "https://api.quran.com/api/v4/chapters/1";
const HEALTH_CHECK_TIMEOUT_MS = 3000;
const CONNECTION_POLL_INTERVAL_MS = 15_000;

async function fetchOfflineAsset(
  absoluteUrl: string,
  signal: AbortSignal,
): Promise<Response> {
  const localFallback = localAssetUrl(absoluteUrl);
  const candidates = [absoluteUrl];
  if (localFallback !== absoluteUrl) {
    candidates.push(new URL(localFallback, window.location.origin).href);
  }
  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, {
        signal,
        cache: "no-store",
      });
      if (response.ok) return response;
      lastError = new Error(`Failed to download ${candidate}: ${response.status}`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      lastError = error;
    }
  }
  throw lastError;
}

async function getCachedPathSet(cacheName: string): Promise<Set<string>> {
  if (typeof caches === "undefined") return new Set();
  const cache = await caches.open(cacheName);
  const requests = await cache.keys();
  return new Set(requests.map((request) => cachedPathForUrl(request.url)));
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [statusReady, setStatusReady] = useState(false);
  const [quranDownloaded, setQuranDownloaded] = useState(false);
  const [downloadState, setDownloadState] = useState<OfflineDownloadState>("idle");
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const urls = useMemo(() => getQuranOfflineUrls(), []);
  const [progress, setProgress] = useState<OfflineProgress>({
    completed: 0,
    total: urls.length,
  });

  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);
  const connectionCheckRef = useRef(0);
  const searchIndexSyncRef = useRef<Promise<void> | null>(null);

  const refreshQuranStatus = useCallback(async () => {
    if (typeof caches === "undefined") {
      setQuranDownloaded(false);
      setStatusReady(true);
      return;
    }
    try {
      const result = await checkQuranDownloadStatus();
      // Legacy downloads that have the full layout/fonts stay readable even
      // if their search index is still missing (it is fetched when online).
      setQuranDownloaded(result.baseComplete);
      if (!runningRef.current) {
        setProgress({ completed: result.completed, total: result.total });
        if (result.complete) setDownloadState("idle");
      }
    } catch {
      setQuranDownloaded(false);
    } finally {
      setStatusReady(true);
    }
  }, []);

  const refreshConnectionStatus = useCallback(async (): Promise<boolean> => {
    const checkId = connectionCheckRef.current + 1;
    connectionCheckRef.current = checkId;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
    }

    if (typeof fetch !== "function") {
      const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
      if (checkId === connectionCheckRef.current) setIsOnline(online);
      return online;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, HEALTH_CHECK_TIMEOUT_MS);

    try {
      // Real browsers probe an already allow-listed remote API so the status
      // reflects actual internet availability without spending Vercel Function
      // invocations (including when the app is served from localhost).
      // Automated browsers (Playwright) use the local endpoint so tests do not
      // depend on external network access.
      const useSameOriginProbe =
        typeof navigator !== "undefined" && Boolean(navigator.webdriver);
      // Both origins bypass the service worker's cached app shell responses.
      await fetch(useSameOriginProbe ? HEALTH_CHECK_URL : EXTERNAL_HEALTH_CHECK_URL, {
        method: useSameOriginProbe ? "GET" : "HEAD",
        mode: useSameOriginProbe ? "same-origin" : "no-cors",
        credentials: useSameOriginProbe ? "same-origin" : "omit",
        cache: "no-store",
        signal: controller.signal,
      });
      if (checkId === connectionCheckRef.current) {
        setIsOnline(true);
      }
      return true;
    } catch {
      if (checkId === connectionCheckRef.current) {
        setIsOnline(false);
      }
      return false;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (isOnline) {
      if (navigator.onLine !== false) delete root.dataset.offline;
    } else {
      root.dataset.offline = "1";
    }
  }, [isOnline]);

  useEffect(() => {
    const handleOffline = () => {
      connectionCheckRef.current += 1;
      setIsOnline(false);
    };
    const handleOnline = () => {
      void refreshConnectionStatus();
    };
    const handleFocus = () => {
      void refreshConnectionStatus();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshConnectionStatus();
      }
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
    }
    void refreshConnectionStatus();

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshConnectionStatus();
      }
    }, CONNECTION_POLL_INTERVAL_MS);

    setBannerDismissed(readString(STORAGE_KEYS.offlineQuranBannerDismissed) === "1");
    void refreshQuranStatus();
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(pollId);
    };
  }, [refreshQuranStatus, refreshConnectionStatus]);

  const cacheSearchIndex = useCallback(async (): Promise<boolean> => {
    if (typeof caches === "undefined") return false;
    try {
      const cachedPaths = await getCachedPathSet(SEARCH_INDEX_CACHE);
      if (cachedPaths.has(cachedPathForUrl(SEARCH_INDEX_URL))) return true;
      const absoluteUrl = new URL(SEARCH_INDEX_URL, window.location.origin).href;
      const response = await fetchOfflineAsset(
        absoluteUrl,
        new AbortController().signal,
      );
      const cache = await caches.open(SEARCH_INDEX_CACHE);
      await cache.put(absoluteUrl, response);
      return true;
    } catch {
      return false;
    }
  }, []);

  // Downloads created before the search index was part of the full Quran
  // download get it automatically on the next online visit.
  useEffect(() => {
    if (
      !statusReady ||
      !isOnline ||
      !quranDownloaded ||
      runningRef.current ||
      searchIndexSyncRef.current
    ) {
      return;
    }
    const task = (async () => {
      const status = await checkQuranDownloadStatus();
      if (status.complete) return;
      if (await cacheSearchIndex()) await refreshQuranStatus();
    })().finally(() => {
      if (searchIndexSyncRef.current === task) searchIndexSyncRef.current = null;
    });
    searchIndexSyncRef.current = task;
  }, [
    cacheSearchIndex,
    isOnline,
    quranDownloaded,
    refreshQuranStatus,
    statusReady,
  ]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    writeString(STORAGE_KEYS.offlineQuranBannerDismissed, "1");
  }, []);

  // Offline client navigation cannot rely on fresh Next RSC responses; turn
  // internal link clicks into full page loads so the service worker can serve
  // the cached route HTML. This listener stays attached while online too so
  // an early tap after losing connection still takes the full-page path.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const offline =
        !isOnline ||
        navigator.onLine === false ||
        document.documentElement.dataset.offline === "1";
      if (!offline) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as Element | null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.dataset.localizedLink === "false"
      ) {
        return;
      }
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      try {
        window.sessionStorage.setItem(OFFLINE_NAV_FLAG, "1");
      } catch {
        // Ignore unavailable session storage.
      }
      window.location.assign(url.href);
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [isOnline]);

  const cancelDownload = useCallback(() => {
    abortRef.current?.abort();
    if (runningRef.current) {
      setDownloadState("paused");
    }
  }, []);

  const startDownload = useCallback(async () => {
    if (runningRef.current || typeof caches === "undefined") return;
    const online = await refreshConnectionStatus();
    if (!online) {
      setDownloadError("online");
      setDownloadState("error");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    runningRef.current = true;
    setDownloadError(null);
    setDownloadState("downloading");

    // Explicit download is the opt-in point for the offline worker.
    await enableOfflineMode({ feature: "quran" });
    if (controller.signal.aborted) {
      runningRef.current = false;
      abortRef.current = null;
      setDownloadState("paused");
      return;
    }

    try {
      const quranCache = await caches.open(QURAN_OFFLINE_CACHE);
      const searchCache = await caches.open(SEARCH_INDEX_CACHE);
      const allUrls = getQuranOfflineUrls();
      const [quranCachedPaths, searchCachedPaths] = await Promise.all([
        getCachedPathSet(QURAN_OFFLINE_CACHE),
        getCachedPathSet(SEARCH_INDEX_CACHE),
      ]);
      const missing = allUrls.filter((url) => {
        const cachedPaths =
          getQuranOfflineCacheName(url) === SEARCH_INDEX_CACHE
            ? searchCachedPaths
            : quranCachedPaths;
        return !cachedPaths.has(cachedPathForUrl(url));
      });
      let completed = allUrls.length - missing.length;
      setProgress({ completed, total: allUrls.length });

      let cursor = 0;
      const worker = async () => {
        while (!controller.signal.aborted) {
          const index = cursor;
          cursor += 1;
          if (index >= missing.length) return;
          const url = missing[index];
          const absoluteUrl = new URL(url, window.location.origin).href;
          const response = await fetchOfflineAsset(absoluteUrl, controller.signal);
          const targetCache =
            getQuranOfflineCacheName(url) === SEARCH_INDEX_CACHE
              ? searchCache
              : quranCache;
          await targetCache.put(absoluteUrl, response);
          completed += 1;
          if (completed === allUrls.length || completed % 4 === 0) {
            setProgress({ completed, total: allUrls.length });
          }
        }
      };

      await Promise.all(Array.from({ length: DOWNLOAD_CONCURRENCY }, () => worker()));
      if (controller.signal.aborted) {
        setDownloadState("paused");
        return;
      }

      const result = await checkQuranDownloadStatus();
      setProgress({ completed: result.completed, total: result.total });
      if (!result.complete) {
        throw new Error("Quran download incomplete");
      }
      setQuranDownloaded(true);
      setDownloadState("idle");
    } catch (error) {
      controller.abort();
      if (error instanceof DOMException && error.name === "AbortError") {
        setDownloadState("paused");
      } else if (!(await refreshConnectionStatus())) {
        setDownloadState("paused");
      } else {
        setDownloadError("failed");
        setDownloadState("error");
      }
      // Keep partial cache for resume and sync progress to what is on disk.
      try {
        const result = await checkQuranDownloadStatus();
        setProgress({ completed: result.completed, total: result.total });
        setQuranDownloaded(false);
      } catch {
        // Ignore status errors after a failed download.
      }
    } finally {
      runningRef.current = false;
      abortRef.current = null;
    }
  }, [refreshConnectionStatus]);

  const removeQuranDownload = useCallback(async () => {
    abortRef.current?.abort();
    await removeQuranDownloadCaches();
    setQuranDownloaded(false);
    setDownloadState("idle");
    setDownloadError(null);
    setProgress({ completed: 0, total: urls.length });
    await reconcileOfflineModeAfterRemoval();
  }, [urls.length]);

  const clearOfflineCaches = useCallback(async () => {
    abortRef.current?.abort();
    if (typeof caches !== "undefined") {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        // Ignore cache clearing failures.
      }
    }
    await disableOfflineMode({ clearManagedCaches: false });
    setQuranDownloaded(false);
    setDownloadState("idle");
    setDownloadError(null);
    setProgress({ completed: 0, total: urls.length });
  }, [urls.length]);

  const percent = useMemo(() => {
    if (progress.total <= 0) return 0;
    return Math.min(100, Math.round((progress.completed / progress.total) * 100));
  }, [progress]);

  const value = useMemo<OfflineContextValue>(
    () => ({
      isOnline,
      statusReady,
      quranDownloaded,
      downloadState,
      progress,
      downloadError,
      bannerDismissed,
      startDownload: () => {
        void startDownload();
      },
      cancelDownload,
      removeQuranDownload,
      clearOfflineCaches,
      refreshQuranStatus,
      refreshConnectionStatus,
      dismissBanner,
      percent,
    }),
    [
      isOnline,
      statusReady,
      quranDownloaded,
      downloadState,
      progress,
      downloadError,
      bannerDismissed,
      startDownload,
      cancelDownload,
      removeQuranDownload,
      clearOfflineCaches,
      refreshQuranStatus,
      refreshConnectionStatus,
      dismissBanner,
      percent,
    ],
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineContextValue {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error("useOffline must be used within an OfflineProvider");
  }
  return context;
}
