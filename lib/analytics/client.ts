"use client";

import { readString, writeString } from "@/lib/storage";
import {
  isExcludedAnalyticsPath,
  sanitizeAnalyticsMetadata,
  type AnalyticsDeviceType,
  type AnalyticsEventName,
  type AnalyticsMetadata,
} from "./shared";

const VISITOR_KEY = "analyticsVisitorId:v1";
const SESSION_KEY = "analyticsSession:v1";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const ENDPOINT = "/api/analytics/collect";

let memoryVisitorId = "";
let memorySessionId = "";
let memorySessionActivity = 0;

function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the deterministic-enough fallback below.
  }
  const random = Math.random().toString(36).slice(2, 12);
  return `v-${Date.now().toString(36)}-${random}`;
}

function getVisitorId(): string {
  if (memoryVisitorId) return memoryVisitorId;

  const stored = readString(VISITOR_KEY, "");
  if (stored) {
    memoryVisitorId = stored;
    return stored;
  }

  const next = randomId();
  memoryVisitorId = next;
  writeString(VISITOR_KEY, next);
  return next;
}

function readSession(): { id: string; last: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: unknown; last?: unknown };
    if (
      typeof parsed.id !== "string" ||
      !parsed.id ||
      typeof parsed.last !== "number" ||
      !Number.isFinite(parsed.last)
    ) {
      return null;
    }
    return { id: parsed.id, last: parsed.last };
  } catch {
    return null;
  }
}

function writeSession(id: string, last: number): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, last }));
  } catch {
    // Storage can be unavailable (private mode, quota). Keep in-memory value.
  }
}

function getSessionId(): string {
  const now = Date.now();
  if (memorySessionId && now - memorySessionActivity < SESSION_TIMEOUT_MS) {
    memorySessionActivity = now;
    return memorySessionId;
  }

  const stored = readSession();
  if (stored && now - stored.last < SESSION_TIMEOUT_MS) {
    memorySessionId = stored.id;
    memorySessionActivity = now;
    writeSession(stored.id, now);
    return stored.id;
  }

  const next = randomId();
  memorySessionId = next;
  memorySessionActivity = now;
  writeSession(next, now);
  return next;
}

const BOT_UA_PATTERN =
  /bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|python-requests|curl\/|wget\/|go-http-client|node-fetch|axios\//i;

function isTrackingAllowed(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (process.env.NODE_ENV !== "production") return false;
  if (BOT_UA_PATTERN.test(navigator.userAgent || "")) return false;

  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    doNotTrack?: string | null;
  };
  const legacyDnt = (window as Window & { doNotTrack?: string | null }).doNotTrack;

  if (nav.globalPrivacyControl === true) return false;
  if (nav.doNotTrack === "1" || legacyDnt === "1") return false;

  return true;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;

  const mediaMatches =
    typeof window.matchMedia === "function" &&
    ["(display-mode: standalone)", "(display-mode: fullscreen)", "(display-mode: minimal-ui)"].some(
      (query) => window.matchMedia(query).matches,
    );

  const iosStandalone =
    "standalone" in navigator &&
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return mediaMatches || iosStandalone;
}

function detectDeviceType(): AnalyticsDeviceType {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth < 768) return "mobile";
  if (window.innerWidth < 1024) return "tablet";
  return "desktop";
}

function sendPayload(payload: Record<string, unknown>): void {
  const body = JSON.stringify(payload);

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }
  } catch {
    // Fall through to fetch.
  }

  try {
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
  } catch {
    // Never let analytics break a user action.
  }
}

export function trackEvent(
  name: AnalyticsEventName,
  metadata?: AnalyticsMetadata,
  pathOverride?: string,
): void {
  if (!isTrackingAllowed()) return;

  const pathname =
    pathOverride ||
    (typeof window !== "undefined" ? window.location.pathname : "/") ||
    "/";
  if (isExcludedAnalyticsPath(pathname)) return;

  const cleanMetadata = sanitizeAnalyticsMetadata(metadata);
  sendPayload({
    name,
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    path: pathname,
    deviceType: detectDeviceType(),
    isPwa: isStandalonePwa(),
    ...(Object.keys(cleanMetadata).length ? { metadata: cleanMetadata } : {}),
  });
}

export function trackEventOnce(
  storageKey: string,
  name: AnalyticsEventName,
  metadata?: AnalyticsMetadata,
): void {
  if (typeof window === "undefined") return;
  if (readString(storageKey, "") === "1") return;
  writeString(storageKey, "1");
  trackEvent(name, metadata);
}

export function trackPageView(pathname?: string): void {
  trackEvent("page_view", undefined, pathname);
}

export function initPwaTracking(): () => void {
  if (!isTrackingAllowed()) return () => {};

  const reportLaunch = () => {
    const key = "analyticsPwaLaunchSent:v1";
    try {
      if (window.sessionStorage.getItem(key) === "1") return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Best effort only.
    }
    trackEvent("pwa_launch");
  };

  if (isStandalonePwa()) {
    if (readString("analyticsPwaInstalled:v1", "") !== "1") {
      writeString("analyticsPwaInstalled:v1", "1");
      trackEvent("pwa_install", { source: "standalone" });
    }
    reportLaunch();
  }

  const onInstalled = () => {
    if (readString("analyticsPwaInstalled:v1", "") === "1") return;
    writeString("analyticsPwaInstalled:v1", "1");
    trackEvent("pwa_install", { source: "appinstalled" });
  };

  window.addEventListener("appinstalled", onInstalled);
  return () => window.removeEventListener("appinstalled", onInstalled);
}
