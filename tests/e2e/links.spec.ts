import { expect, test } from "@playwright/test";

const pagesWithLinks = [
  "/en",
  "/ar",
  "/en/read-quran/surah/1",
  "/ar/read-quran/surah/1",
  "/en/read-quran/juz/1",
  "/ar/read-quran/juz/1",
  "/en/read-hadith",
  "/ar/read-hadith",
  "/en/read-hadith/book/sahih-bukhari",
  "/ar/read-hadith/book/sahih-bukhari",
  "/en/listen-quran",
  "/ar/listen-quran",
  "/en/listen-quran/reciter/ar.alafasy",
  "/ar/listen-quran/reciter/ar.alafasy",
  "/en/radios",
  "/en/azkar",
  "/ar/azkar",
  "/en/azkar/category/morning_azkar",
  "/ar/azkar/category/morning_azkar",
  "/en/prayer-times",
  "/en/qibla",
  "/en/tasbeeh",
  "/en/search-ayah",
  "/en/generate-ayah-image",
  "/en/sadaqa-garya",
  "/en/saved-ayahs",
  "/en/favourites",
  "/en/sadaqat",
  "/en/more",
  "/ar/more",
];

async function allowMoreRoute(page: import("@playwright/test").Page, route: string) {
  if (!route.includes("/more")) return;
  await page.context().addCookies([
    {
      name: "bottom_nav",
      value: "1",
      url: process.env.E2E_BASE_URL || "http://localhost:3000",
    },
  ]);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

test("internal links keep the active locale", async ({ page }) => {
  test.setTimeout(120_000);

  for (const route of pagesWithLinks) {
    await allowMoreRoute(page, route);
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(150);

    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      );

    for (const href of hrefs) {
      expect(href, `${route} rendered an unprefixed internal link: ${href}`).toMatch(
        /^\/(ar|en)(\/|$)/,
      );
    }
  }
});

test("primary internal links resolve", async ({ page, request }) => {
  test.setTimeout(120_000);
  const paths = new Set<string>();

  for (const route of pagesWithLinks) {
    await allowMoreRoute(page, route);
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(150);

    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) =>
        links
          .map((link) => link.getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      );

    for (const href of hrefs) {
      paths.add(href.split("#")[0]);
    }
  }

  // Every chapter page fetches the external Hadith API. Checking every
  // crawlable chapter link in both locales exhausts its rate limit; keep one
  // representative chapter per locale here. Presence of all chapter links is
  // covered by the crawlability suite.
  const hadithChapterPattern = /^\/(?:en|ar)\/read-hadith\/book\/[^/]+\/chapter\/\d+$/;
  const pathsToCheck = new Set(
    [...paths].filter((path) => !hadithChapterPattern.test(path)),
  );
  for (const locale of ["en", "ar"]) {
    const sample = [...paths]
      .sort()
      .find(
        (path) =>
          path.startsWith(`/${locale}/read-hadith/book/`) &&
          path.endsWith("/chapter/1") &&
          hadithChapterPattern.test(path),
      );
    if (sample) pathsToCheck.add(sample);
  }

  for (const path of pathsToCheck) {
    const response = await request.get(path);
    expect(response.status(), `${path} returned ${response.status()}`).toBeLessThan(400);
  }
});
