import {
  AUDIO_OFFLINE_CACHE,
  QURAN_OFFLINE_CACHE,
  RECITATION_OFFLINE_CACHE,
} from "@/lib/offline/constants";
import { coreOfflineRoutes } from "@/lib/offline/coreRoutes";
import { STORAGE_KEYS, readJSON, readString, writeString } from "@/lib/storage";

const MANAGED_CACHE_PREFIX = "muslim-";
const LEGACY_CLEANUP_RELOAD_KEY = "offlineLegacyWorkerCleanupReloaded:v1";
const SERVICE_WORKER_URL = "/sw.js";
const PRIME_OFFLINE_APP_MESSAGE = "PRIME_OFFLINE_APP";
const WORKER_ACTIVATION_TIMEOUT_MS = 8_000;
const SURAH_COUNT = 114;
const JUZ_COUNT = 30;

/** Caches that hold user-requested offline content and survive worker cleanup. */
const OFFLINE_DATA_CACHES = [
  QURAN_OFFLINE_CACHE,
  AUDIO_OFFLINE_CACHE,
  RECITATION_OFFLINE_CACHE,
] as const;

export interface OfflinePrimePlan {
  routes: string[];
  includeRecitationAssets: boolean;
}

export type OfflinePrimeTarget =
  | { feature: "quran" }
  | { feature: "read-audio"; surahNumber: number }
  | { feature: "listen-audio"; editionId: string; surahNumber: number }
  | { feature: "recitation" };

interface OfflineAudioManifestItem {
  mode?: unknown;
  sourceId?: unknown;
  surah?: unknown;
}

function canUseServiceWorker(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator
  );
}

/** True when the page is running as an installed app (including iOS). */
export function isStandaloneApp(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  let displayModeStandalone = false;
  try {
    displayModeStandalone =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    displayModeStandalone = false;
  }
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayModeStandalone || iosStandalone;
}

/** True after `appinstalled` or when launched in standalone mode. */
export function isInstalledApp(): boolean {
  return isStandaloneApp() || readString(STORAGE_KEYS.offlineInstalledApp) === "1";
}

export function markInstalledApp(): void {
  writeString(STORAGE_KEYS.offlineInstalledApp, "1");
}

function currentLocale(): "ar" | "en" {
  if (typeof document !== "undefined") {
    const lang = document.documentElement.lang?.toLowerCase();
    if (lang === "en") return "en";
    if (lang === "ar") return "ar";
  }
  if (typeof window !== "undefined") {
    const segment = window.location.pathname.split("/")[1];
    if (segment === "en") return "en";
  }
  return "ar";
}

async function cacheHasEntries(cacheName: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  try {
    if (!(await caches.has(cacheName))) return false;
    const cache = await caches.open(cacheName);
    return (await cache.keys()).length > 0;
  } catch {
    return false;
  }
}

function readOfflineAudioManifest(): OfflineAudioManifestItem[] {
  try {
    const parsed: unknown = JSON.parse(
      readString(STORAGE_KEYS.offlineAudioManifest, "[]"),
    );
    return Array.isArray(parsed) ? (parsed as OfflineAudioManifestItem[]) : [];
  } catch {
    return [];
  }
}

function isSurahNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= SURAH_COUNT
  );
}

function fullQuranRoutes(locale: "ar" | "en"): string[] {
  const base = `/${locale}`;
  const routes = [base, `${base}/read-quran`];
  for (let surah = 1; surah <= SURAH_COUNT; surah += 1) {
    routes.push(`${base}/read-quran/surah/${surah}`);
  }
  for (let juz = 1; juz <= JUZ_COUNT; juz += 1) {
    routes.push(`${base}/read-quran/juz/${juz}`);
  }
  return routes;
}

function readingAudioRoutes(locale: "ar" | "en", surahNumbers: number[]): string[] {
  const base = `/${locale}`;
  const routes = [base, `${base}/read-quran`];
  for (const surah of new Set(surahNumbers)) {
    if (isSurahNumber(surah)) routes.push(`${base}/read-quran/surah/${surah}`);
  }
  return routes;
}

function listeningAudioRoutes(
  locale: "ar" | "en",
  entries: { editionId: string; surah: number }[],
): string[] {
  const base = `/${locale}`;
  const routes = new Set([base, `${base}/listen-quran`]);
  for (const entry of entries) {
    if (!entry.editionId || !isSurahNumber(entry.surah)) continue;
    const edition = encodeURIComponent(entry.editionId);
    routes.add(`${base}/listen-quran/reciter/${edition}`);
    routes.add(`${base}/listen-quran/reciter/${edition}/${entry.surah}`);
  }
  return [...routes];
}

function recitationRoutes(locale: "ar" | "en"): string[] {
  const base = `/${locale}`;
  return [base, `${base}/recitation`];
}

function khatmaRoutes(locale: "ar" | "en"): string[] {
  const base = `/${locale}`;
  const stored = readJSON<unknown>(STORAGE_KEYS.khatmat, []);
  if (!Array.isArray(stored)) return [];
  const routes: string[] = [];
  for (const item of stored) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { id?: unknown }).id;
    if (typeof id !== "string" || !id.trim()) continue;
    routes.push(`${base}/read-quran/khatma/${encodeURIComponent(id)}`);
  }
  return [...new Set(routes)];
}

function mergePlan(
  plan: OfflinePrimePlan,
  routes: string[],
  includeRecitationAssets = false,
): OfflinePrimePlan {
  return {
    routes: [...new Set([...plan.routes, ...routes])],
    includeRecitationAssets: plan.includeRecitationAssets || includeRecitationAssets,
  };
}

/**
 * Derives the routes needed to open already-downloaded content offline. Only
 * features with data on disk are included.
 */
async function buildPlanFromOfflineData(locale: "ar" | "en"): Promise<OfflinePrimePlan> {
  let plan: OfflinePrimePlan = { routes: [], includeRecitationAssets: false };

  if (await cacheHasEntries(QURAN_OFFLINE_CACHE)) {
    plan = mergePlan(plan, fullQuranRoutes(locale));
  }

  if (await cacheHasEntries(AUDIO_OFFLINE_CACHE)) {
    const manifest = readOfflineAudioManifest();
    const readSurahs = manifest
      .filter(
        (entry) =>
          entry.mode === "ayah" &&
          typeof entry.sourceId === "string" &&
          entry.sourceId.length > 0 &&
          isSurahNumber(entry.surah),
      )
      .map((entry) => entry.surah as number);
    const listenEntries = manifest
      .filter(
        (entry) =>
          entry.mode === "surah" &&
          typeof entry.sourceId === "string" &&
          entry.sourceId.length > 0 &&
          isSurahNumber(entry.surah),
      )
      .map((entry) => ({
        editionId: entry.sourceId as string,
        surah: entry.surah as number,
      }));

    if (readSurahs.length > 0) {
      plan = mergePlan(plan, readingAudioRoutes(locale, readSurahs));
    }
    if (listenEntries.length > 0) {
      plan = mergePlan(plan, listeningAudioRoutes(locale, listenEntries));
    }
    // Cache exists but its manifest is unavailable: keep the audio hubs usable.
    if (readSurahs.length === 0 && listenEntries.length === 0) {
      plan = mergePlan(plan, readingAudioRoutes(locale, []));
      plan = mergePlan(plan, listeningAudioRoutes(locale, []));
    }
  }

  if (await cacheHasEntries(RECITATION_OFFLINE_CACHE)) {
    plan = mergePlan(plan, recitationRoutes(locale), true);
  }

  return plan;
}

async function buildPrimePlan(
  locale: "ar" | "en",
  target?: OfflinePrimeTarget,
): Promise<OfflinePrimePlan> {
  let plan = await buildPlanFromOfflineData(locale);
  // The installed/core set is included on every prime so downloads extend it
  // instead of replacing it. Existing khatmas get their reader page cached so
  // "Continue" works offline after the Quran download.
  plan = mergePlan(plan, coreOfflineRoutes(locale));
  plan = mergePlan(plan, khatmaRoutes(locale));
  if (!target) return plan;

  if (target.feature === "quran") {
    return mergePlan(plan, fullQuranRoutes(locale));
  }
  if (target.feature === "read-audio") {
    return mergePlan(plan, readingAudioRoutes(locale, [target.surahNumber]));
  }
  if (target.feature === "listen-audio") {
    return mergePlan(
      plan,
      listeningAudioRoutes(locale, [
        { editionId: target.editionId, surah: target.surahNumber },
      ]),
    );
  }
  return mergePlan(plan, recitationRoutes(locale), true);
}

export function isOfflineModeEnabled(): boolean {
  return readString(STORAGE_KEYS.offlineModeEnabled) === "1";
}

/** True when this browser already stores an explicit offline download. */
export async function hasOfflineData(): Promise<boolean> {
  for (const cacheName of OFFLINE_DATA_CACHES) {
    if (await cacheHasEntries(cacheName)) return true;
  }
  return false;
}

export function markOfflineModeEnabled(): void {
  writeString(STORAGE_KEYS.offlineModeEnabled, "1");
}

function waitForWorkerActivation(
  registration: ServiceWorkerRegistration,
  pendingWorker: ServiceWorker,
): Promise<ServiceWorker | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (worker: ServiceWorker | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pendingWorker.removeEventListener("statechange", handleStateChange);
      resolve(worker);
    };
    const handleStateChange = () => {
      if (pendingWorker.state === "activated") {
        finish(registration.active ?? pendingWorker);
      } else if (pendingWorker.state === "redundant") {
        finish(null);
      }
    };
    const timer = setTimeout(
      () => finish(registration.active ?? null),
      WORKER_ACTIVATION_TIMEOUT_MS,
    );
    pendingWorker.addEventListener("statechange", handleStateChange);
    handleStateChange();
  });
}

/**
 * Register the offline worker and ask it to cache only the routes/assets for
 * the requested feature. Install itself caches just the minimal offline shell.
 */
export async function registerOfflineServiceWorker(
  plan?: OfflinePrimePlan,
): Promise<ServiceWorkerRegistration | null> {
  if (!canUseServiceWorker()) return null;

  try {
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
      scope: "/",
      updateViaCache: "none",
    });

    // Makes a browser controlled by a previous auto-registering worker pick
    // up the new minimal worker on this visit instead of waiting for a later
    // navigation.
    await registration.update().catch(() => undefined);

    const pending = registration.waiting ?? registration.installing;
    let active = registration.active;
    if (pending) {
      active = await waitForWorkerActivation(registration, pending);
    } else if (!active) {
      active = await Promise.race([
        navigator.serviceWorker.ready.then((ready) => ready.active).catch(() => null),
        new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), WORKER_ACTIVATION_TIMEOUT_MS),
        ),
      ]);
    }

    const primePlan = plan ?? (await buildPlanFromOfflineData(currentLocale()));
    if (primePlan.routes.length > 0 || primePlan.includeRecitationAssets) {
      active?.postMessage({
        type: PRIME_OFFLINE_APP_MESSAGE,
        routes: primePlan.routes,
        includeRecitationAssets: primePlan.includeRecitationAssets,
      });
    }
    return registration;
  } catch {
    return null;
  }
}

async function unregisterServiceWorkers(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations.map((registration) => registration.unregister().catch(() => false)),
    );
  } catch {
    // Unregistration is best effort.
  }
}

async function deleteManagedCaches(includeOfflineData: boolean): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    const managed = new Set<string>(OFFLINE_DATA_CACHES);
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(
          (key) =>
            key.startsWith(MANAGED_CACHE_PREFIX) &&
            (includeOfflineData || !managed.has(key)),
        )
        .map((key) => caches.delete(key).catch(() => false)),
    );
  } catch {
    // Cache cleanup is best effort.
  }
}

/**
 * Called when the user explicitly starts an offline download or explicitly
 * saves offline content. Sets the persistent opt-in, registers the worker,
 * and asks it to cache only what the selected feature needs.
 */
export async function enableOfflineMode(target?: OfflinePrimeTarget): Promise<void> {
  if (typeof window === "undefined") return;
  markOfflineModeEnabled();
  const locale = currentLocale();
  const plan = await buildPrimePlan(locale, target);
  if (canUseServiceWorker()) {
    await registerOfflineServiceWorker(plan);
  }
}

/**
 * Cache one localized route after an online action (for example creating a
 * khatma). Does nothing for normal browser visitors without offline mode.
 */
export async function primeLocalizedOfflineRoute(
  pathname: string,
): Promise<void> {
  if (typeof window === "undefined" || !pathname.startsWith("/")) return;
  if (!isInstalledApp() && !isOfflineModeEnabled() && !(await hasOfflineData())) {
    return;
  }
  if (!canUseServiceWorker()) return;
  const locale = currentLocale();
  const route = `/${locale}${pathname.replace(/^\/+/, "")}`;
  await registerOfflineServiceWorker({
    routes: [route],
    includeRecitationAssets: false,
  });
}

/**
 * Register the installed app's worker and cache the core offline set for the
 * current language. Called from the `appinstalled` event and standalone launch.
 */
export async function registerInstalledAppOffline(): Promise<void> {
  if (typeof window === "undefined") return;
  markInstalledApp();
  if (!canUseServiceWorker()) return;
  const locale = currentLocale();
  const plan = await buildPrimePlan(locale);
  await registerOfflineServiceWorker(plan);
}

/**
 * Runs once on production page mount. Normal browser visitors get no worker or
 * cache. Installed apps register and prime the core set immediately; visitors
 * with an explicit download keep only their downloaded features plus the core
 * set.
 */
export async function syncOfflineServiceWorkerOnVisit(): Promise<void> {
  if (process.env.NODE_ENV !== "production") return;

  if (isInstalledApp()) {
    markInstalledApp();
    const locale = currentLocale();
    const plan = await buildPrimePlan(locale);
    if (canUseServiceWorker()) {
      await registerOfflineServiceWorker(plan);
    }
    return;
  }

  const preferred = isOfflineModeEnabled();
  if (preferred || (await hasOfflineData())) {
    if (!preferred) markOfflineModeEnabled();
    const locale = currentLocale();
    const plan = await buildPrimePlan(locale);
    if (canUseServiceWorker()) {
      await registerOfflineServiceWorker(plan);
    }
    return;
  }

  // A still-active legacy worker can keep serving/caching the current page
  // after unregister() until the document unloads. Reload once so the visitor
  // lands on an uncontrolled page with a truly clean cache state.
  const hadController =
    "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);
  await unregisterServiceWorkers();
  await deleteManagedCaches(true);
  if (hadController) {
    try {
      if (window.sessionStorage.getItem(LEGACY_CLEANUP_RELOAD_KEY) !== "1") {
        window.sessionStorage.setItem(LEGACY_CLEANUP_RELOAD_KEY, "1");
        window.location.reload();
      }
    } catch {
      // A blocked reload still leaves the registration unregistered; the
      // leftover cache is cleared on the next visit.
    }
  }
}

/**
 * Disable offline mode, unregister the worker, and remove the worker's caches.
 * Offline downloads are removed separately by their owning UI.
 */
export async function disableOfflineMode(
  options: { clearManagedCaches?: boolean; force?: boolean } = {},
): Promise<void> {
  if (typeof window === "undefined") return;
  // Cleanup must never remove the installed app's core cache.
  if (isInstalledApp() && options.force !== true) return;
  writeString(STORAGE_KEYS.offlineModeEnabled, "0");
  await unregisterServiceWorkers();
  if (options.clearManagedCaches !== false) {
    await deleteManagedCaches(true);
  }
}

/**
 * Keeps the worker alive while any offline download remains. Once the last
 * download is removed, the opt-in flag is cleared and the worker is removed,
 * except in the installed app where the core cache must remain.
 */
export async function reconcileOfflineModeAfterRemoval(): Promise<void> {
  if (typeof window === "undefined") return;
  if (await hasOfflineData()) return;
  if (isInstalledApp()) {
    const locale = currentLocale();
    const plan = await buildPrimePlan(locale);
    if (canUseServiceWorker()) {
      await registerOfflineServiceWorker(plan);
    }
    return;
  }
  await disableOfflineMode();
}
