// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

import {
  fetchSavedHadithText,
  fetchSavedTafsirText,
} from "@/lib/offline/savedContent";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("saved offline text snapshots", () => {
  it("stores hadith Arabic and English text verbatim from the API", async () => {
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input), "http://localhost");
      expect(url.pathname).toBe("/api/hadith");
      expect(url.searchParams.get("mode")).toBe("hadiths");
      expect(url.searchParams.get("book")).toBe("sahih-bukhari");
      expect(url.searchParams.get("hadithNumber")).toBe("1");
      return jsonResponse({
        hadiths: {
          data: [
            {
              hadithNumber: "1",
              bookSlug: "sahih-bukhari",
              hadithArabic: "  إنما الأعمال بالنيات  ",
              hadithEnglish: "Actions are judged by intentions.",
              englishNarrator: "Umar ibn Al-Khattab",
              status: "Sahih",
            },
          ],
        },
      });
    });

    await expect(
      fetchSavedHadithText("sahih-bukhari", 1, fetcher),
    ).resolves.toEqual({
      textAr: "  إنما الأعمال بالنيات  ",
      textEn: "Actions are judged by intentions.",
      narratorEn: "Umar ibn Al-Khattab",
      status: "Sahih",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("returns null when a saved hadith is unavailable", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ error: "down" }, 503));
    await expect(
      fetchSavedHadithText("sahih-bukhari", 2, fetcher),
    ).resolves.toBeNull();

    const emptyFetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ hadiths: { data: [] } }));
    await expect(
      fetchSavedHadithText("sahih-bukhari", 2, emptyFetcher),
    ).resolves.toBeNull();
  });

  it("stores tafsir text verbatim for a saved ayah", async () => {
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input), "http://localhost");
      expect(url.pathname).toBe("/api/tafseer");
      expect(url.searchParams.get("tafseerId")).toBe("2");
      expect(url.searchParams.get("surahNumber")).toBe("1");
      expect(url.searchParams.get("ayahNumber")).toBe("1");
      return jsonResponse({ text: "  التفسير كما ورد  " });
    });

    await expect(
      fetchSavedTafsirText(2, 1, 1, fetcher),
    ).resolves.toBe("  التفسير كما ورد  ");
  });

  it("returns null for missing or invalid tafsir data", async () => {
    await expect(fetchSavedTafsirText(0, 1, 1)).resolves.toBeNull();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({}));
    await expect(fetchSavedTafsirText(2, 1, 1, fetcher)).resolves.toBeNull();
  });
});
