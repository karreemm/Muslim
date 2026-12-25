// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchUpstreamHadith,
  HadithUpstreamError,
  resetHadithRateLimitState,
} from "@/lib/hadith/serverApi";
import { installFakeIncrementalCache } from "./helpers/fakeIncrementalCache";

let uninstall: (() => void) | null = null;

const HADITH_LIST_RESPONSE = {
  status: 200,
  hadiths: {
    current_page: 1,
    last_page: 1,
    total: 1,
    data: [{ id: 1, hadithNumber: "1", hadithArabic: "text" }],
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

beforeEach(() => {
  vi.stubEnv("HADITH_API_KEY", "unit-test-key");
  vi.stubEnv("HADITH_API_BASE_URL", "https://hadith.example/api");
  resetHadithRateLimitState();
});

afterEach(() => {
  uninstall?.();
  uninstall = null;
  resetHadithRateLimitState();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("fetchUpstreamHadith caching", () => {
  it("caches a validated response and ignores query parameter order", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(HADITH_LIST_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchUpstreamHadith({
      mode: "hadiths",
      book: "sahih-bukhari",
      paginate: "10",
      page: "1",
    });
    const second = await fetchUpstreamHadith({
      page: "1",
      paginate: "10",
      book: "sahih-bukhari",
      mode: "hadiths",
    });

    expect(first).toEqual(HADITH_LIST_RESPONSE);
    expect(second).toEqual(HADITH_LIST_RESPONSE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(1);

    const cacheKeys = [...fake.store.keys()];
    expect(cacheKeys.every((key) => !key.includes("unit-test-key"))).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.origin).toBe("https://hadith.example");
    expect(parsed.pathname).toBe("/api/hadiths");
    expect((init as RequestInit).cache).toBe("no-store");
    expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
  });

  it("does not cache an invalid upstream 200 and retries once", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ status: 200 }))
      .mockResolvedValueOnce(jsonResponse(HADITH_LIST_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    const error = await fetchUpstreamHadith({
      mode: "hadiths",
      book: "sahih-bukhari",
      paginate: "10",
      page: "2",
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HadithUpstreamError);
    expect((error as HadithUpstreamError).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(0);

    await expect(
      fetchUpstreamHadith({
        mode: "hadiths",
        book: "sahih-bukhari",
        paginate: "10",
        page: "2",
      }),
    ).resolves.toEqual(HADITH_LIST_RESPONSE);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await fetchUpstreamHadith({
      mode: "hadiths",
      book: "sahih-bukhari",
      paginate: "10",
      page: "2",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fake.store.size).toBe(1);
  });

  it("retries a transient upstream 5xx once", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream error", { status: 502 }))
      .mockResolvedValueOnce(jsonResponse(HADITH_LIST_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchUpstreamHadith({
        mode: "hadiths",
        book: "sahih-bukhari",
        paginate: "10",
        page: "1",
      }),
    ).resolves.toEqual(HADITH_LIST_RESPONSE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(1);
  });

  it("honours upstream 429 Retry-After and stops hammering during cooldown", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ error: "Too many requests" }, 429, {
        "retry-after": "7",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchUpstreamHadith({ mode: "books" }).catch(
      (caught: unknown) => caught,
    );
    expect(first).toBeInstanceOf(HadithUpstreamError);
    expect((first as HadithUpstreamError).status).toBe(429);
    expect((first as HadithUpstreamError).retryAfterSec).toBe(7);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(0);

    const second = await fetchUpstreamHadith({ mode: "books" }).catch(
      (caught: unknown) => caught,
    );
    expect(second).toBeInstanceOf(HadithUpstreamError);
    expect((second as HadithUpstreamError).status).toBe(429);
    expect((second as HadithUpstreamError).retryAfterSec).toBeGreaterThanOrEqual(1);
    expect((second as HadithUpstreamError).retryAfterSec).toBeLessThanOrEqual(7);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry an upstream authentication failure", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ error: "Invalid key" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const error = await fetchUpstreamHadith({ mode: "books" }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(HadithUpstreamError);
    expect((error as HadithUpstreamError).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(0);
  });
});
