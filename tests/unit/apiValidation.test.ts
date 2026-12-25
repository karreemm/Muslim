// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getHadith } from "@/app/api/hadith/route";
import { GET as getTafseer } from "@/app/api/tafseer/route";
import { GET as searchQuran } from "@/app/api/search-quran/route";
import { fetchUpstreamHadith } from "@/lib/hadith/serverApi";

function get(handler: (request: Request) => Promise<Response> | Response, query: string) {
  return handler(new Request(`http://localhost/api/test?${query}`));
}

describe("GET /api/search-quran validation", () => {
  it.each([
    "q=%D8%A7%D9%84%D9%84%D9%87&surah=999",
    "q=%D8%A7%D9%84%D9%84%D9%87&surah=abc",
    "q=%D8%A7%D9%84%D9%84%D9%87&limit=101",
    "q=%D8%A7%D9%84%D9%84%D9%87&limit=1.5",
    "q=%D8%A7%D9%84%D9%84%D9%87&page=0",
    "q=%D8%A7%D9%84%D9%84%D9%87&wholeWord=maybe",
    "q=%D8%A7%D9%84%D9%84%D9%87&unknown=1",
  ])("rejects invalid input: %s", async (query) => {
    const response = await get(searchQuran, query);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("accepts a real surah and bounded pagination", async () => {
    const response = await get(
      searchQuran,
      "q=%D8%A7%D9%84%D9%84%D9%87&surah=2&page=1&limit=5&wholeWord=true",
    );
    expect(response.status).toBe(200);
  });
});

describe("GET /api/tafseer validation", () => {
  it.each([
    "tafseerId=999&surahNumber=1&ayahNumber=1",
    "tafseerId=bad&surahNumber=1&ayahNumber=1",
    "tafseerId=1&surahNumber=115&ayahNumber=1",
    "tafseerId=1&surahNumber=1&ayahNumber=8",
    "tafseerId=1&surahNumber=1",
    "tafseerId=1&surahNumber=1&ayahNumber=1&extra=1",
  ])("rejects invalid input: %s", async (query) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await get(getTafseer, query);
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("requests a known tafsir book and ayah", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("http://api.quran-tafseer.com/tafseer/1/2/255");
      return new Response(JSON.stringify({ text: "tafsir" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await get(getTafseer, "tafseerId=1&surahNumber=2&ayahNumber=255");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

vi.mock("@/lib/hadith/serverApi", () => ({
  fetchUpstreamHadith: vi.fn(async () => ({ books: [{ id: "sahih-bukhari" }] })),
  HadithUpstreamError: class HadithUpstreamError extends Error {},
}));

describe("GET /api/hadith validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    "",
    "mode=unknown",
    "mode=chapters",
    "mode=chapters&bookSlug=unknown&paginate=10&page=1",
    "mode=chapters&bookSlug=sahih-bukhari&paginate=501&page=1",
    "mode=chapters&bookSlug=sahih-bukhari&paginate=10&page=0",
    "mode=hadiths&book=unknown",
    "mode=hadiths&book=sahih-bukhari&chapter=9999",
    "mode=hadiths&chapter=1",
    "mode=hadiths&book=sahih-bukhari&status=Unknown",
    "mode=hadiths&book=sahih-bukhari&hadithNumber=abc",
    "mode=hadiths&book=sahih-bukhari&paginate=101&page=1",
    `mode=hadiths&book=sahih-bukhari&hadithEnglish=${"x".repeat(201)}`,
    "mode=hadiths&book=sahih-bukhari&unknown=1",
    "mode=books&book=sahih-bukhari",
  ])("rejects invalid input: %s", async (query) => {
    const response = await get(getHadith, query);
    expect(response.status).toBe(400);
  });

  it.each(["Sahih", "Hasan", "Da`eef"])(
    "forwards the exact upstream status value %s",
    async (status) => {
      const response = await get(
        getHadith,
        `mode=hadiths&book=sahih-bukhari&status=${encodeURIComponent(status)}&paginate=10&page=1`,
      );
      expect(response.status).toBe(200);
      expect(fetchUpstreamHadith).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: "hadiths",
          book: "sahih-bukhari",
          status,
          paginate: "10",
          page: "1",
        }),
        expect.anything(),
      );
    },
  );

  it("rejects status values that are not the exact upstream spellings", async () => {
    for (const status of ["sahih", "Daif", "Da'eef", "Sahih "]) {
      const response = await get(
        getHadith,
        `mode=hadiths&book=sahih-bukhari&status=${encodeURIComponent(status)}`,
      );
      expect(response.status).toBe(400);
    }
  });

  it("accepts the real chapter listing and chapter query used by the app", async () => {
    const chapters = await get(
      getHadith,
      "mode=chapters&bookSlug=sahih-bukhari&paginate=500&page=1",
    );
    expect(chapters.status).toBe(200);

    const hadiths = await get(
      getHadith,
      "mode=hadiths&book=sahih-bukhari&chapter=1&paginate=10&page=1",
    );
    expect(hadiths.status).toBe(200);

    const search = await get(
      getHadith,
      "mode=hadiths&book=sahih-bukhari&hadithEnglish=mercy&paginate=10&page=1",
    );
    expect(search.status).toBe(200);
  });
});
