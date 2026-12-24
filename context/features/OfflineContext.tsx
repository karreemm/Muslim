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
  OFFLINE_NAV_FLAG,
  QURAN_OFFLINE_CACHE,
  SEARCH_INDEX_CACHE,
  SEARCH_INDEX_URL,
  cachedPathForUrl,
  getQuranOfflineUrls,
} from "@/lib/offline/constants";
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

const OfflineContext = createContext<OfflineContextValue | undefined>(
  undefined,
);

const DOWNLOAD_CONCURRENCY = 6;
const HEALTH_CHECK_URL = "/api/health";
const EXTERNAL_HEALTH_CHECK_URL =
  "https://api.quran.com/api/v4/chapters/1";
const HEALTH_CHECK_TIMEOUT_MS = 3000;
const CONNECTION_POLL_INTERVAL_MS = 15_000;

async function getCachedPathSet(cacheName: string): Promise<Set<string>> {
  if (typeof caches === "undefined") return new Set();
  const cache = await caches.open(cacheName);
  const requests = await cache.keys();
  return new Set(requests.map((request) => cachedPathForUrl(request.url)));
}

function expectedPathSet() {
  return new Set(getQuranOfflineUrls().map(cachedPathForUrl));
}

async function checkQuranComplete(): Promise<{
  complete: boolean;
  completed: number;
  total: number;
}> {
  const paths = expectedPathSet();
  if (
    typeof caches === "undefined" ||
    !(await caches.has(QURAN_OFFLINE_CACHE).catch(() => false))
  ) {
    return { complete: false, completed: 0, total: paths.size };
  }
  const cached = await getCachedPathSet(QURAN_OFFLINE_CACHE);
  let completed = 0;
  for (const path of paths) {
    if (cached.has(path)) completed += 1;
  }
  return { complete: completed === paths.size, completed, total: paths.size };
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [statusReady, setStatusReady] = useState(false);
  const [quranDownloaded, setQuranDownloaded] = useState(false);
  const [downloadState, setDownloadState] =
    useState<OfflineDownloadState>("idle");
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

  const refreshQuranStatus = useCallback(async () => {
    if (typeof caches === "undefined") {
      setQuranDownloaded(false);
      setStatusReady(true);
      return;
    }
    try {
      const result = await checkQuranComplete();
      setQuranDownloaded(result.complete);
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
      const online =
        typeof navigator === "undefined" ? true : navigator.onLine !== false;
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
      await fetch(
        useSameOriginProbe ? HEALTH_CHECK_URL : EXTERNAL_HEALTH_CHECK_URL,
        {
          method: useSameOriginProbe ? "GET" : "HEAD",
          mode: useSameOriginProbe ? "same-origin" : "no-cors",
          credentials: useSameOriginProbe ? "same-origin" : "omit",
          cache: "no-store",
          signal: controller.signal,
        },
      );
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

    setBannerDismissed(
      readString(STORAGE_KEYS.offlineQuranBannerDismissed) === "1",
    );
    void refreshQuranStatus();
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(pollId);
    };
  }, [refreshQuranStatus, refreshConnectionStatus]);

  // Warm the search index into Cache Storage in the background so offline
  // search works even if the user never opened the search page online.
  useEffect(() => {
    if (!isOnline || typeof caches === "undefined") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const warm = async () => {
        try {
          const existing = await caches.match(SEARCH_INDEX_URL);
          if (existing) return;
          const response = await fetch(SEARCH_INDEX_URL, {
            cache: "no-store",
          });
          if (!response.ok || cancelled) return;
          const cache = await caches.open(SEARCH_INDEX_CACHE);
          await cache.put(SEARCH_INDEX_URL, response.clone());
        } catch {
          // Warmup is best effort; online search still works.
        }
      };
      void warm();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOnline]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    writeString(STORAGE_KEYS.offlineQuranBannerDismissed, "1");
  }, []);

  // Offline client navigation cannot rely on fresh Next RSC responses; turn
  // internal link clicks into full page loads so the service worker can serve
  // the cached route HTML.
  useEffect(() => {
    if (isOnline) return;
    const handleClick = (event: MouseEvent) => {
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

    try {
      const cache = await caches.open(QURAN_OFFLINE_CACHE);
      const allUrls = getQuranOfflineUrls();
      const cachedPaths = await getCachedPathSet(QURAN_OFFLINE_CACHE);
      const missing = allUrls.filter(
        (url) => !cachedPaths.has(cachedPathForUrl(url)),
      );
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
          const response = await fetch(absoluteUrl, {
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok) {
            throw new Error(`Failed to download ${url}: ${response.status}`);
          }
          await cache.put(absoluteUrl, response);
          completed += 1;
          if (completed === allUrls.length || completed % 4 === 0) {
            setProgress({ completed, total: allUrls.length });
          }
        }
      };

      await Promise.all(
        Array.from({ length: DOWNLOAD_CONCURRENCY }, () => worker()),
      );
      if (controller.signal.aborted) {
        setDownloadState("paused");
        return;
      }

      const result = await checkQuranComplete();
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
        const result = await checkQuranComplete();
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
    if (typeof caches !== "undefined") {
      try {
        await caches.delete(QURAN_OFFLINE_CACHE);
      } catch {
        // Cache may already be gone.
      }
    }
    setQuranDownloaded(false);
    setDownloadState("idle");
    setDownloadError(null);
    setProgress({ completed: 0, total: urls.length });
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

  return (
    <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error("useOffline must be used within an OfflineProvider");
  }
  return context;
}
