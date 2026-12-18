// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import { POST as collect } from "@/app/api/analytics/collect/route";
import {
  createInsightsSessionToken,
  getAnalyticsServerConfig,
  getCountryFromHeaders,
  getInsightsAdminConfig,
  hashAnalyticsValue,
  isBotUserAgent,
  verifyInsightsPassword,
  verifyInsightsSessionToken,
} from "@/lib/analytics/server";

const ENV_KEYS = [
  "ANALYTICS_SUPABASE_URL",
  "ANALYTICS_SUPABASE_SERVICE_ROLE_KEY",
  "ANALYTICS_HASH_SALT",
  "ANALYTICS_TABLE",
  "ANALYTICS_DASHBOARD_PASSWORD",
  "ANALYTICS_SESSION_SECRET",
  "VERCEL_ENV",
] as const;

function stubAnalyticsEnv(overrides: Partial<Record<(typeof ENV_KEYS)[number], string>> = {}) {
  vi.stubEnv("ANALYTICS_SUPABASE_URL", "https://analytics.example.test");
  vi.stubEnv("ANALYTICS_SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
  vi.stubEnv("ANALYTICS_HASH_SALT", "test-hash-salt");
  vi.stubEnv("ANALYTICS_TABLE", "site_analytics_events");
  vi.stubEnv("VERCEL_ENV", "production");
  for (const [key, value] of Object.entries(overrides)) {
    vi.stubEnv(key, value);
  }
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "page_view",
    visitorId: "visitor-12345678",
    sessionId: "session-12345678",
    path: "/ar/read-quran/surah/2?q=ignored",
    deviceType: "mobile",
    isPwa: false,
    ...overrides,
  };
}

function jsonRequest(payload: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/analytics/collect", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      "x-forwarded-for": "203.0.113.50",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("analytics server helpers", () => {
  it("requires complete analytics storage config", () => {
    for (const key of ENV_KEYS) vi.stubEnv(key, "");
    expect(getAnalyticsServerConfig()).toBeNull();

    stubAnalyticsEnv();
    expect(getAnalyticsServerConfig()).toEqual({
      url: "https://analytics.example.test",
      serviceRoleKey: "test-service-key",
      table: "site_analytics_events",
      hashSalt: "test-hash-salt",
    });
  });

  it("hashes visitor values deterministically with the configured salt", () => {
    const a = hashAnalyticsValue("visitor-1", "salt-a");
    const b = hashAnalyticsValue("visitor-1", "salt-a");
    const c = hashAnalyticsValue("visitor-1", "salt-b");

    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  it("requires a strong, non-placeholder admin config", () => {
    vi.stubEnv("ANALYTICS_DASHBOARD_PASSWORD", "correct-horse-battery");
    vi.stubEnv("ANALYTICS_SESSION_SECRET", "too-short");
    expect(getInsightsAdminConfig()).toBeNull();

    vi.stubEnv("ANALYTICS_SESSION_SECRET", "s".repeat(32));
    expect(getInsightsAdminConfig()).toEqual({
      password: "correct-horse-battery",
      sessionSecret: "s".repeat(32),
    });

    vi.stubEnv("ANALYTICS_DASHBOARD_PASSWORD", "short");
    expect(getInsightsAdminConfig()).toBeNull();

    vi.stubEnv("ANALYTICS_DASHBOARD_PASSWORD", "replace-with-a-strong-dashboard-password");
    vi.stubEnv("ANALYTICS_SESSION_SECRET", "replace-with-at-least-32-random-characters");
    expect(getInsightsAdminConfig()).toBeNull();
  });

  it("rejects copied placeholder analytics storage values", () => {
    vi.stubEnv("ANALYTICS_SUPABASE_URL", "https://your-analytics-project.supabase.co");
    vi.stubEnv("ANALYTICS_SUPABASE_SERVICE_ROLE_KEY", "your-analytics-service-role-key");
    vi.stubEnv("ANALYTICS_HASH_SALT", "replace-with-a-long-random-salt");
    vi.stubEnv("ANALYTICS_TABLE", "site_analytics_events");
    expect(getAnalyticsServerConfig()).toBeNull();

    stubAnalyticsEnv({ ANALYTICS_HASH_SALT: "replace-with-a-long-random-salt" });
    expect(getAnalyticsServerConfig()).toBeNull();
  });

  it("verifies passwords without leaking length", () => {
    expect(verifyInsightsPassword("correct", "correct")).toBe(true);
    expect(verifyInsightsPassword("wrong", "correct")).toBe(false);
    expect(verifyInsightsPassword("", "correct")).toBe(false);
    expect(verifyInsightsPassword("a", "bb")).toBe(false);
  });

  it("signs, verifies, expires, and rejects tampered session tokens", () => {
    const secret = "s".repeat(32);
    const now = 1_700_000_000_000;
    const token = createInsightsSessionToken(secret, now, 3600);

    expect(verifyInsightsSessionToken(token, secret, now + 1000)).toBe(true);
    expect(verifyInsightsSessionToken(token, secret, now + 3600 * 1000)).toBe(false);
    expect(verifyInsightsSessionToken(token, `${secret}!`, now + 1000)).toBe(false);
    expect(verifyInsightsSessionToken(`${token}x`, secret, now + 1000)).toBe(false);
    expect(verifyInsightsSessionToken(undefined, secret, now + 1000)).toBe(false);
  });

  it("detects obvious bots and reads country headers", () => {
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);

    expect(
      getCountryFromHeaders(new Headers({ "x-vercel-ip-country": "eg" })),
    ).toBe("EG");
    expect(getCountryFromHeaders(new Headers())).toBeNull();
  });
});

describe("POST /api/analytics/collect", () => {
  it("silently no-ops when analytics storage is not configured", async () => {
    for (const key of ENV_KEYS) vi.stubEnv(key, "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await collect(jsonRequest(validPayload()));

    expect(response.status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stores normalized, hashed events with server-derived feature and locale", async () => {
    stubAnalyticsEnv();
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await collect(
      jsonRequest(
        validPayload({
          metadata: {
            wholeWord: true,
            nested: { skipped: true },
          },
        }),
        { "x-vercel-ip-country": "EG" },
      ),
    );

    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://analytics.example.test/rest/v1/site_analytics_events");
    expect(init.method).toBe("POST");

    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      event_name: "page_view",
      feature: "quran",
      page_path: "/read-quran/surah/[n]",
      locale: "ar",
      device_type: "mobile",
      is_pwa: false,
      country: "EG",
      metadata: { wholeWord: true },
    });
    expect(body.visitor_hash).toBe(hashAnalyticsValue("visitor-12345678", "test-hash-salt"));
    expect(body.session_hash).toBe(hashAnalyticsValue("session-12345678", "test-hash-salt"));
    expect(JSON.stringify(body)).not.toContain("visitor-12345678");
    expect(JSON.stringify(body)).not.toContain("session-12345678");
  });

  it("rejects unknown events, bot traffic, and private insights paths", async () => {
    stubAnalyticsEnv();
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const unknown = await collect(jsonRequest(validPayload({ name: "unknown_event" })));
    expect(unknown.status).toBe(400);

    const bot = await collect(
      jsonRequest(validPayload(), { "user-agent": "Googlebot/2.1" }),
    );
    expect(bot.status).toBe(204);

    const insights = await collect(
      jsonRequest(validPayload({ path: "/en/insights" })),
    );
    expect(insights.status).toBe(204);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("skips preview deployments", async () => {
    stubAnalyticsEnv({ VERCEL_ENV: "preview" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await collect(jsonRequest(validPayload()));

    expect(response.status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
