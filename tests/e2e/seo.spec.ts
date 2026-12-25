import { expect, test } from "@playwright/test";

const cases = [
  {
    path: "/en",
    title: /Muslim: Read Quran Online, Hadith, Azkar & Prayer Times/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar",
    title: /مسلم: القرآن الكريم والحديث والأذكار ومواقيت الصلاة/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/read-quran",
    title: /Read Quran Online by Surah or Juz with Tafsir \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/read-quran",
    title: /القرآن الكريم مكتوب كاملاً بالرسم العثماني \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/read-quran/surah/1",
    title: /Surah Al-Fatiha: Read & Listen with Tafsir \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/read-quran/surah/1",
    title: /سورة الفاتحة مكتوبة كاملة مع التفسير والاستماع \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/read-quran/juz/1",
    title: /Juz 1 of the Quran: Read & Listen \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/read-quran/juz/1",
    title: /الجزء ١ من القرآن الكريم: قراءة واستماع \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/read-hadith/book/sahih-bukhari",
    title: /Sahih Bukhari: Read Hadith Online by Chapter \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/read-hadith/book/sahih-bukhari",
    title: /صحيح البخاري: قراءة الأحاديث حسب الأبواب \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/read-hadith/book/sahih-bukhari/chapter/1",
    title: /Sahih Bukhari, Revelation: Hadiths \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/read-hadith/book/sahih-bukhari/chapter/1",
    title: /صحيح البخاري - أحاديث كتاب بدء الوحى \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/listen-quran/reciter/mp3quran.123.123",
    title: /^Mishary .* — Hafs .* — Murattal \| Muslim$/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/listen-quran/reciter/mp3quran.123.123",
    title: /^تلاوة .* \| مسلم$/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/azkar/category/27",
    title: /^Words of remembrance for morning and evening \| Muslim$/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/azkar/category/27",
    title: /^أذكار الصباح والمساء \| مسلم$/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/prayer-times",
    title: /Prayer Times Today: Egypt & Your Location \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/prayer-times",
    title: /مواقيت الصلاة اليوم في مصر وحسب موقعك \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/qibla",
    title: /Qibla Direction Finder: Online Qibla Compass \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/qibla",
    title: /تحديد اتجاه القبلة: بوصلة القبلة أونلاين \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
  {
    path: "/en/sadaqa-garya",
    title: /Create a Sadaqah Jariyah Page for a Loved One \| Muslim/,
    lang: "en",
    dir: "ltr",
  },
  {
    path: "/ar/sadaqa-garya",
    title: /إنشاء صفحة صدقة جارية للمتوفى \| مسلم/,
    lang: "ar",
    dir: "rtl",
  },
];

for (const entry of cases) {
  test(`${entry.path} has locale-aware metadata`, async ({ page }) => {
    await page.goto(entry.path, { waitUntil: "domcontentloaded" });

    await expect(page).toHaveTitle(entry.title);
    await expect(page.locator("html")).toHaveAttribute("lang", entry.lang);
    await expect(page.locator("html")).toHaveAttribute("dir", entry.dir);

    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description?.trim().length).toBeGreaterThan(20);

    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).toMatch(
      new RegExp(`${entry.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    );

    const alternates = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((links) =>
        links.map((link) => ({
          hreflang: link.getAttribute("hreflang"),
          href: link.getAttribute("href"),
        })),
      );

    expect(alternates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ hreflang: "ar", href: expect.stringContaining("/ar") }),
        expect.objectContaining({ hreflang: "en", href: expect.stringContaining("/en") }),
      ]),
    );
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

test("square app icons are available and declared", async ({ request }) => {
  for (const icon of [
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable-512.png",
    "/icons/apple-touch-icon.png",
  ]) {
    const response = await request.get(icon);
    expect(response.ok(), `${icon} returned ${response.status()}`).toBeTruthy();
    expect(response.headers()["content-type"]).toContain("image/png");
  }

  const manifest = await request.get("/manifest.webmanifest");
  const data = (await manifest.json()) as {
    icons?: Array<{ src: string; sizes: string; purpose?: string }>;
  };

  expect(data.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192" }),
      expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512" }),
      expect.objectContaining({
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        purpose: "maskable",
      }),
    ]),
  );
});

test("localized public pages are cacheable and do not set a language cookie", async ({
  request,
}) => {
  const response = await request.get("/en/read-quran/surah/1", {
    headers: { "accept-language": "ar" },
  });
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["set-cookie"]).toBeUndefined();
  if (process.env.CI) {
    expect(response.headers()["cache-control"]).not.toContain("no-store");
  }
});

test("llms.txt is available and uses the configured site origin", async ({ request }) => {
  const response = await request.get("/llms.txt");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("text/plain");
  const text = await response.text();
  expect(text).toContain("# Muslim");
  expect(text).toContain("/read-quran/surah/1");
  expect(text).toContain("## بالعربية");
  expect(text).toContain("/en/recitation");
});

test("search-ayah is indexable, but ?q= results are noindex", async ({ request }) => {
  const base = await request.get("/en/search-ayah");
  expect(base.ok()).toBeTruthy();
  const baseHtml = await base.text();
  expect(baseHtml).not.toContain('content="noindex');

  const result = await request.get("/en/search-ayah?q=mercy");
  expect(result.ok()).toBeTruthy();
  const resultHtml = await result.text();
  expect(resultHtml).toContain('content="noindex');
});

test("daily detail pages are noindex, follow", async ({ request }) => {
  for (const path of ["/en/daily/ayah/1", "/ar/daily/hadith/1"]) {
    const response = await request.get(path);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    expect(html).toContain('content="noindex, follow"');
  }
});

test("robots.txt allows noindex pages and points to the sitemap", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBeTruthy();
  const robotsText = await robots.text();
  expect(robotsText).toContain("Sitemap:");
  expect(robotsText).toContain("Disallow: /api/");
  expect(robotsText).toContain("Disallow: /ar/listen-quran/reciter/*/*");
  expect(robotsText).toContain("Disallow: /en/listen-quran/reciter/*/*");
  expect(robotsText).toContain("User-Agent: meta-externalagent");
  expect(robotsText).not.toContain("/*/sadaqat");
  expect(robotsText).not.toContain("/*/saved-ayahs");
  expect(robotsText).not.toContain("/*/favourites");
});

test("sitemap.xml exposes public URLs for both locales", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain("<urlset");
  expect(sitemapText).toContain("/en/read-quran/surah/1");
  expect(sitemapText).toContain("/ar/read-quran/surah/1");
  expect(sitemapText).toContain("/en/read-hadith/book/sahih-bukhari/chapter/1");
  expect(sitemapText).toContain('hreflang="ar"');
  expect(sitemapText).toContain('hreflang="en"');
  expect(sitemapText).toContain("/en/recitation");
  expect(sitemapText).not.toMatch(/\/listen-quran\/reciter\/[^/]+\/\d+</);
});
