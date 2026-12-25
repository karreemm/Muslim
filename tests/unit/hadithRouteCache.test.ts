// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getHadith } from "@/app/api/hadith/route";
import { resetHadithRateLimitState } from "@/lib/hadith/serverApi";

function request(query: string) {
  return getHadith(new Request(`http://localhost/api/hadith?${query}`));
}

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
  resetHadithRateLimitState();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/hadith failure handling", () => {
  it("maps upstream 429 to 503 with Retry-After and no-store", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ error: "Too many requests" }, 429, {
        "retry-after": "12",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await request("mode=hadiths&book=sahih-bukhari&paginate=10&page=1");
    expect(first.status).toBe(503);
    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(first.headers.get("retry-after")).toBe("12");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await request("mode=hadiths&book=sahih-bukhari&paginate=10&page=2");
    expect(second.status).toBe(503);
    expect(second.headers.get("cache-control")).toBe("no-store");
    expect(second.headers.get("retry-after")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maps invalid upstream data to 502 no-store without caching it", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await request("mode=hadiths&book=sahih-bukhari&paginate=10&page=1");
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("maps upstream auth failures to 502 no-store without retrying", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ error: "Invalid key" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const response = await request("mode=books");
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("caches a valid response at the CDN for a year", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        status: 200,
        hadiths: { current_page: 1, last_page: 1, total: 0, data: [] },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await request("mode=hadiths&book=sahih-bukhari&paginate=10&page=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=");
    expect(response.headers.get("cache-control")).toContain("stale-while-revalidate=");
  });
});
