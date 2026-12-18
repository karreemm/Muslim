import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import type { AnalyticsMetadata } from "./shared";

export const INSIGHTS_COOKIE_NAME = "muslim_insights_session";
export const INSIGHTS_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export type AnalyticsServerConfig = {
  url: string;
  serviceRoleKey: string;
  table: string;
  hashSalt: string;
};

export type InsightsAdminConfig = {
  password: string;
  sessionSecret: string;
};

function readEnv(name: string): string {
  return (process.env[name] || "").trim();
}

function isPlaceholderValue(value: string): boolean {
  return /(?:\breplace-with\b|\byour-|^your_|change-me|changeme|placeholder|<[^>]+>)/i.test(
    value,
  );
}

/**
 * Analytics storage is intentionally configured with a separate Supabase
 * project/key and server-only variables. Missing config disables analytics
 * cleanly (useful for local clones and preview deployments).
 */
export function getAnalyticsServerConfig(): AnalyticsServerConfig | null {
  const url = readEnv("ANALYTICS_SUPABASE_URL");
  const serviceRoleKey = readEnv("ANALYTICS_SUPABASE_SERVICE_ROLE_KEY");
  const hashSalt = readEnv("ANALYTICS_HASH_SALT");

  if (!url || !serviceRoleKey || !hashSalt) return null;
  if (
    isPlaceholderValue(url) ||
    isPlaceholderValue(serviceRoleKey) ||
    isPlaceholderValue(hashSalt)
  ) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  } catch {
    return null;
  }

  const table = readEnv("ANALYTICS_TABLE") || "site_analytics_events";
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) return null;

  return {
    url: url.replace(/\/+$/, ""),
    serviceRoleKey,
    table,
    hashSalt,
  };
}

export function getInsightsAdminConfig(): InsightsAdminConfig | null {
  const password = readEnv("ANALYTICS_DASHBOARD_PASSWORD");
  const sessionSecret = readEnv("ANALYTICS_SESSION_SECRET");

  if (
    !password ||
    password.length < 12 ||
    isPlaceholderValue(password) ||
    sessionSecret.length < 32 ||
    isPlaceholderValue(sessionSecret)
  ) {
    return null;
  }
  return { password, sessionSecret };
}

export function hashAnalyticsValue(value: string, salt: string): string {
  return createHmac("sha256", salt).update(value).digest("hex");
}

export function createInsightsSessionToken(
  secret: string,
  nowMs = Date.now(),
  ttlSeconds = INSIGHTS_SESSION_TTL_SECONDS,
): string {
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(nowMs / 1000) + ttlSeconds,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyInsightsSessionToken(
  token: string | undefined,
  secret: string,
  nowMs = Date.now(),
): boolean {
  if (!token || !secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;

  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return false;
  if (!timingSafeEqual(actualBuffer, expectedBuffer)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: unknown;
    };
    return (
      typeof parsed.exp === "number" &&
      Number.isFinite(parsed.exp) &&
      parsed.exp > Math.floor(nowMs / 1000)
    );
  } catch {
    return false;
  }
}

export function verifyInsightsPassword(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

const BOT_UA_PATTERN =
  /bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|python-requests|curl\/|wget\/|go-http-client|node-fetch|axios\//i;

export function isBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return BOT_UA_PATTERN.test(userAgent);
}

export function getCountryFromHeaders(headers: Headers): string | null {
  const raw =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    "";
  const country = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) ? country : null;
}

export type AnalyticsInsertRow = {
  event_name: string;
  feature: string;
  visitor_hash: string;
  session_hash: string;
  page_path: string;
  locale: string | null;
  device_type: string;
  is_pwa: boolean;
  country: string | null;
  metadata: AnalyticsMetadata;
};

export async function insertAnalyticsEvent(row: AnalyticsInsertRow): Promise<void> {
  const config = getAnalyticsServerConfig();
  if (!config) return;

  const response = await fetch(`${config.url}/rest/v1/${config.table}`, {
    method: "POST",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(row),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Analytics insert failed with status ${response.status}`);
  }
}

export type InsightsKpis = {
  uniqueVisitors: number;
  sessions: number;
  pageViews: number;
  pwaInstalls: number;
  pwaActiveUsers: number;
  modelDownloads: number;
};

export type InsightsDailyPoint = {
  date: string;
  visitors: number;
  pageViews: number;
  pwaInstalls: number;
  modelDownloads: number;
};

export type InsightsFeatureRow = {
  feature: string;
  pageViews: number;
  uniqueVisitors: number;
  actions: number;
  actionUsers: number;
  sessions: number;
  lastUsedAt: string | null;
};

export type InsightsEventRow = {
  name: string;
  count: number;
  uniqueUsers: number;
};

export type InsightsPageRow = {
  path: string;
  pageViews: number;
  uniqueVisitors: number;
};

export type InsightsBreakdownRow = {
  key: string;
  sessions: number;
  visitors: number;
};

export type InsightsPayload = {
  days: number;
  generatedAt: string;
  kpis: InsightsKpis;
  allTime: InsightsKpis;
  daily: InsightsDailyPoint[];
  features: InsightsFeatureRow[];
  topPages: InsightsPageRow[];
  events: InsightsEventRow[];
  locales: InsightsBreakdownRow[];
  devices: InsightsBreakdownRow[];
  countries: Array<{ key: string; visitors: number }>;
};

export async function fetchAnalyticsInsights(days: number): Promise<InsightsPayload> {
  const config = getAnalyticsServerConfig();
  if (!config) throw new Error("Analytics storage is not configured");

  const safeDays = Number.isFinite(days) ? Math.max(0, Math.min(3650, Math.round(days))) : 30;
  const response = await fetch(`${config.url}/rest/v1/rpc/analytics_insights`, {
    method: "POST",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_days: safeDays }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Analytics query failed with status ${response.status}`);
  }

  const data = (await response.json()) as InsightsPayload | InsightsPayload[];
  const result = Array.isArray(data) ? data[0] : data;
  if (!result || typeof result !== "object") {
    throw new Error("Analytics query returned an invalid payload");
  }

  return result;
}
