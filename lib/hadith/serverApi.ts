import { createCachedQuery } from "@/lib/cache/cachedQuery";
import { getHadithEnv } from "@/lib/env";
import { HADITH_REVALIDATE_SECONDS } from "./constants";

export class HadithUpstreamError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterSec?: number;

  constructor(status: number, body: unknown, retryAfterSec?: number) {
    super(`Hadith upstream request failed with status ${status}`);
    this.name = "HadithUpstreamError";
    this.status = status;
    this.body = body;
    this.retryAfterSec = retryAfterSec;
  }
}

const HADITH_ALLOWED_KEYS = [
  "hadithEnglish",
  "hadithUrdu",
  "hadithArabic",
  "hadithNumber",
  "book",
  "chapter",
  "status",
  "paginate",
  "page",
] as const;

const HADITH_UPSTREAM_TIMEOUT_MS = 15_000;
const HADITH_RETRY_DELAY_MS = 200;
const HADITH_DEFAULT_RETRY_AFTER_SECONDS = 60;
const HADITH_CACHE_TAG = "hadith-api";

let rateLimitCooldownUntil = 0;

/** Exposed for tests; production relies on the short in-process cooldown. */
export function resetHadithRateLimitState(): void {
  rateLimitCooldownUntil = 0;
}

function parseRetryAfter(raw: string | null): number {
  if (!raw) return HADITH_DEFAULT_RETRY_AFTER_SECONDS;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(Math.ceil(seconds), 3600);
  }
  const date = Date.parse(raw);
  if (Number.isFinite(date)) {
    const deltaMs = date - Date.now();
    if (deltaMs > 0) return Math.min(Math.ceil(deltaMs / 1000), 3600);
  }
  return HADITH_DEFAULT_RETRY_AFTER_SECONDS;
}

function isValidHadithResponse(mode: string, data: Record<string, unknown>): boolean {
  if (typeof data.status === "number" && data.status >= 400) return false;

  if (mode === "books") {
    const books = data.books;
    return (
      Array.isArray(books) &&
      books.length > 0 &&
      books.every((book) => Boolean(book) && typeof book === "object")
    );
  }

  if (mode === "chapters") {
    const chapters = data.chapters;
    if (Array.isArray(chapters)) {
      return chapters.every((chapter) => Boolean(chapter) && typeof chapter === "object");
    }
    if (chapters && typeof chapters === "object") {
      const rows = (chapters as { data?: unknown }).data;
      return (
        Array.isArray(rows) &&
        rows.every((chapter) => Boolean(chapter) && typeof chapter === "object")
      );
    }
    return false;
  }

  if (mode === "hadiths") {
    const hadiths = data.hadiths;
    if (!hadiths || typeof hadiths !== "object" || Array.isArray(hadiths)) {
      return false;
    }
    const rows = (hadiths as { data?: unknown }).data;
    return (
      Array.isArray(rows) &&
      rows.every((hadith) => Boolean(hadith) && typeof hadith === "object")
    );
  }

  return false;
}

function normalizeParams(
  params: Record<string, string | number | undefined>,
): Record<string, string | number> {
  const normalized: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params).sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      normalized[key] = value;
    }
  }
  return normalized;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestUpstreamHadith(
  params: Record<string, string | number>,
): Promise<Record<string, unknown>> {
  const { HADITH_API_BASE_URL: baseUrl, HADITH_API_KEY: apiKey } = getHadithEnv();

  const mode = String(params.mode ?? "").trim();
  if (!mode) {
    throw new Error("mode is required");
  }

  const now = Date.now();
  if (rateLimitCooldownUntil > now) {
    throw new HadithUpstreamError(
      429,
      { error: "Hadith upstream rate limit cooldown" },
      Math.max(1, Math.ceil((rateLimitCooldownUntil - now) / 1000)),
    );
  }

  let endpoint = "";
  const upstreamParams = new URLSearchParams();
  upstreamParams.set("apiKey", apiKey);

  if (mode === "books") {
    endpoint = "/books";
  } else if (mode === "chapters") {
    const bookSlug = String(params.bookSlug ?? "").trim();
    if (!bookSlug) throw new Error("bookSlug is required");
    endpoint = `/${encodeURIComponent(bookSlug)}/chapters`;

    const paginate = params.paginate;
    const page = params.page;
    if (paginate !== undefined && paginate !== "" && !/^\d+$/.test(String(paginate))) {
      throw new Error("Invalid pagination value");
    }
    if (page !== undefined && page !== "" && !/^\d+$/.test(String(page))) {
      throw new Error("Invalid page value");
    }
    if (paginate !== undefined && paginate !== "") {
      upstreamParams.set("paginate", String(paginate));
    }
    if (page !== undefined && page !== "") {
      upstreamParams.set("page", String(page));
    }
  } else if (mode === "hadiths") {
    endpoint = "/hadiths";
    for (const key of HADITH_ALLOWED_KEYS) {
      const value = params[key];
      if (value !== undefined && value !== null && value !== "") {
        upstreamParams.set(key, String(value));
      }
    }
  } else {
    throw new Error("Invalid mode");
  }

  const normalizedBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const targetUrl = `${normalizedBase}${endpoint}?${upstreamParams.toString()}`;

  let lastError: HadithUpstreamError | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const isLastAttempt = attempt === 1;

    try {
      const response = await fetch(targetUrl, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(HADITH_UPSTREAM_TIMEOUT_MS),
        headers: {
          Accept: "application/json",
          "x-api-key": apiKey,
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
        },
      });

      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

      if (!response.ok) {
        if (response.status === 429) {
          const retryAfterSec = parseRetryAfter(response.headers.get("retry-after"));
          rateLimitCooldownUntil = Date.now() + retryAfterSec * 1000;
          throw new HadithUpstreamError(429, data, retryAfterSec);
        }

        const error = new HadithUpstreamError(response.status, data);
        if (response.status >= 500 && !isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      } else if (!isValidHadithResponse(mode, data)) {
        const error = new HadithUpstreamError(502, {
          error: "Invalid hadith upstream response",
        });
        if (!isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      } else {
        rateLimitCooldownUntil = 0;
        return data;
      }
    } catch (error) {
      if (error instanceof HadithUpstreamError) {
        if (error.status >= 500 && error.status !== 429 && !isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      } else if (!isLastAttempt) {
        lastError = new HadithUpstreamError(503, {
          error: error instanceof Error ? error.message : "Upstream unavailable",
        });
      } else {
        throw new HadithUpstreamError(503, {
          error: error instanceof Error ? error.message : "Upstream unavailable",
        });
      }
    }

    if (!isLastAttempt) await delay(HADITH_RETRY_DELAY_MS);
  }

  throw (
    lastError ?? new HadithUpstreamError(503, { error: "Hadith upstream unavailable" })
  );
}

const loadUpstreamHadith = createCachedQuery(requestUpstreamHadith, {
  keyParts: ["hadith-upstream"],
  revalidate: HADITH_REVALIDATE_SECONDS,
  tags: [HADITH_CACHE_TAG],
});

export async function fetchUpstreamHadith(
  params: Record<string, string | number | undefined>,
  _options: { revalidate?: number } = {},
): Promise<Record<string, unknown>> {
  return loadUpstreamHadith(normalizeParams(params));
}
