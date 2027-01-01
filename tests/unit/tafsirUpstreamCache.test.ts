// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/tafseer/route";
import { installFakeIncrementalCache } from "./helpers/fakeIncrementalCache";

let uninstall: (() => void) | null = null;

afterEach(() => {
  uninstall?.();
  uninstall = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function ayahRequest(query = "tafseerId=1&surahNumber=1&ayahNumber=1") {
  return new Request(`http://localhost/api/tafseer?${query}`);
}

describe("GET /api/tafseer caching", () => {
  it("caches a valid empty tafsir response as missing commentary", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        tafseer_id: 1,
        tafseer_name: "Test Tafsir",
        ayah_url: "/quran/1/1/",
        ayah_number: 1,
        text: "",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(ayahRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=");
    expect(await response.json()).toEqual({
      tafseer_id: 1,
      tafseer_name: "Test Tafsir",
      ayah_number: 1,
      text: "",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fake.store.size).toBe(1);
  });

  it("does not cache malformed tafsir payloads and retries upstream", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ text: 123 }))
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse({ text: "Valid tafsir" }));
    vi.stubGlobal("fetch", fetchMock);

    const failed = await GET(ayahRequest());
    expect(failed.status).toBe(503);
    expect(failed.headers.get("cache-control")).toBe("no-store");
    expect(failed.headers.get("retry-after")).toBe("30");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(0);

    const success = await GET(ayahRequest());
    expect(success.status).toBe(200);
    expect(success.headers.get("cache-control")).toContain("s-maxage=");
    expect(await success.json()).toEqual({ text: "Valid tafsir" });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const cached = await GET(ayahRequest());
    expect(cached.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fake.store.size).toBe(1);
  });

  it("retries a transient upstream 5xx once", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("upstream down", { status: 503 }))
      .mockResolvedValueOnce(jsonResponse({ text: "Recovered tafsir" }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(ayahRequest("tafseerId=1&surahNumber=1&ayahNumber=2"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "Recovered tafsir" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(1);
  });

  it("never caches an empty tafsir book list", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 1,
            name: "Test Tafsir",
            language: "ar",
            author: "Author",
            book_name: "Book",
          },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    const failed = await GET(new Request("http://localhost/api/tafseer"));
    expect(failed.status).toBe(503);
    expect(failed.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(0);

    const success = await GET(new Request("http://localhost/api/tafseer"));
    expect(success.status).toBe(200);
    expect(success.headers.get("cache-control")).toContain("s-maxage=");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await GET(new Request("http://localhost/api/tafseer"));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fake.store.size).toBe(1);
  });

  it("returns no-store when the tafsir source stays unavailable", async () => {
    const fake = installFakeIncrementalCache();
    uninstall = fake.uninstall;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(ayahRequest("tafseerId=1&surahNumber=1&ayahNumber=3"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("retry-after")).toBe("30");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fake.store.size).toBe(0);
  });
});
