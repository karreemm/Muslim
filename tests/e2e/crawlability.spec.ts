import { expect, test } from "@playwright/test";
import chaptersData from "@/data/hadith/chapters.json";

test.describe("server HTML crawlable links", () => {
  for (const locale of ["en", "ar"]) {
    test(`/${locale}/read-quran links all surahs and all 30 juz`, async ({ request }) => {
      const response = await request.get(`/${locale}/read-quran`);
      expect(response.ok()).toBeTruthy();
      const html = await response.text();

      const surahNumbers = new Set(
        [...html.matchAll(new RegExp(`/${locale}/read-quran/surah/(\\d+)`, "g"))].map(
          (match) => Number(match[1]),
        ),
      );
      expect(surahNumbers.size).toBe(114);

      const juzNumbers = new Set(
        [...html.matchAll(new RegExp(`/${locale}/read-quran/juz/(\\d+)`, "g"))].map(
          (match) => Number(match[1]),
        ),
      );
      expect([...juzNumbers].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 30 }, (_, index) => index + 1),
      );
    });

    test(`/${locale}/read-hadith/book/sahih-bukhari links all indexed chapters`, async ({
      request,
    }) => {
      const response = await request.get(`/${locale}/read-hadith/book/sahih-bukhari`);
      expect(response.ok()).toBeTruthy();
      const html = await response.text();

      const linked = new Set(
        [
          ...html.matchAll(
            new RegExp(`/${locale}/read-hadith/book/sahih-bukhari/chapter/(\\d+)`, "g"),
          ),
        ].map((match) => Number(match[1])),
      );
      const expected = (
        chaptersData.books["sahih-bukhari" as keyof typeof chaptersData.books] ?? []
      ).map((chapter) => Number(chapter.chapterNumber));

      expect(expected.length).toBeGreaterThan(0);
      for (const chapterNumber of expected) {
        expect(linked.has(chapterNumber)).toBe(true);
      }
    });
  }
});
