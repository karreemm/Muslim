import { expect, test } from "@playwright/test";

test("API cache headers never cache empty or error responses", async ({ request }) => {
  const emptySearch = await request.get("/api/search-quran?q=zzzzzzzz&limit=5");
  expect(emptySearch.status()).toBe(404);
  expect(emptySearch.headers()["cache-control"]).toContain("no-store");

  const invalidSearch = await request.get("/api/search-quran");
  expect(invalidSearch.status()).toBe(400);
  expect(invalidSearch.headers()["cache-control"]).toContain("no-store");

  const invalidTafseer = await request.get(
    "/api/tafseer?tafseerId=999&surahNumber=1&ayahNumber=1",
  );
  expect(invalidTafseer.status()).toBe(400);
  expect(invalidTafseer.headers()["cache-control"]).toContain("no-store");

  const invalidHadith = await request.get("/api/hadith?mode=unknown");
  expect(invalidHadith.status()).toBe(400);
  expect(invalidHadith.headers()["cache-control"]).toContain("no-store");

  const sadaqaList = await request.get("/api/sadaqa-garya");
  expect(sadaqaList.status()).toBe(200);
  expect(sadaqaList.headers()["cache-control"]).toContain("no-store");
  expect(await sadaqaList.json()).toEqual({ deceased: [], ownedSlugs: [] });
});

test("successful search responses keep their CDN cache window", async ({ request }) => {
  const response = await request.get(
    "/api/search-quran?q=%D8%A7%D9%84%D9%84%D9%87&limit=5",
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("s-maxage=86400");
});
