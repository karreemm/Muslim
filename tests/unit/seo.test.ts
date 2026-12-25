// @vitest-environment node

import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { buildManifest } from "@/lib/manifest";
import { SITE_URL, addBrandOnce, createMetadata, localizedUrl } from "@/lib/seo";
import { getSitemapEntries, renderUrlset } from "@/lib/seo/sitemap";
import { absoluteSiteUrl } from "@/lib/site";
import { DEFAULT_EDITION_ID } from "@/lib/services/listenQuran/mp3quran";

describe("createMetadata", () => {
  it("creates English canonical, social, and hreflang metadata", () => {
    const metadata = createMetadata({
      locale: "en",
      title: "Read Quran",
      description: "Read the Quran",
      path: "/read-quran",
    });

    expect(metadata.title).toEqual({ absolute: "Read Quran | Muslim" });
    expect(metadata.description).toBe("Read the Quran");
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/en/read-quran`);
    expect(metadata.alternates?.languages).toEqual({
      ar: `${SITE_URL}/ar/read-quran`,
      en: `${SITE_URL}/en/read-quran`,
      "x-default": `${SITE_URL}/ar/read-quran`,
    });
    expect(metadata.openGraph?.title).toBe("Read Quran | Muslim");
    expect(metadata.openGraph?.locale).toBe("en_US");
    expect(metadata.twitter).toBeDefined();
  });

  it("creates Arabic canonical and social metadata", () => {
    const metadata = createMetadata({
      locale: "ar",
      title: "قراءة القرآن",
      description: "اقرأ القرآن الكريم",
      path: "/read-quran",
    });

    expect(metadata.title).toEqual({ absolute: "قراءة القرآن | مسلم" });
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/ar/read-quran`);
    expect(metadata.openGraph?.title).toBe("قراءة القرآن | مسلم");
    expect(metadata.openGraph?.locale).toBe("ar_AR");
  });

  it("marks private pages as noindex", () => {
    const metadata = createMetadata({
      locale: "en",
      title: "Saved Ayahs",
      path: "/saved-ayahs",
      noIndex: true,
    });

    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("can keep links followable when a route is noindex", () => {
    const metadata = createMetadata({
      locale: "en",
      title: "Daily Ayah",
      path: "/daily/ayah/1",
      noIndex: true,
      follow: true,
    });

    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it("only adds app-level defaults to the root metadata", () => {
    const root = createMetadata({ locale: "en", root: true });
    const child = createMetadata({ locale: "en", title: "Read Quran" });

    expect(root.title).toEqual({
      default: "Muslim: Read Quran Online, Hadith, Azkar & Prayer Times",
      template: "%s | Muslim",
    });
    expect(root.description).toBe(
      "Read and listen to the Holy Quran, explore authentic Hadith, follow morning and evening Azkar, check prayer times and tune in to live Islamic radio.",
    );
    expect(root.metadataBase?.toString()).toBe(`${SITE_URL}/`);
    expect(root.icons).toMatchObject({
      apple: expect.arrayContaining([
        expect.objectContaining({ url: "/icons/apple-touch-icon.png" }),
      ]),
    });
    expect(child.metadataBase).toBeUndefined();
  });

  it("adds the brand once even when a title already includes it", () => {
    expect(addBrandOnce("Read Quran Online", "Muslim")).toBe(
      "Read Quran Online | Muslim",
    );
    expect(
      addBrandOnce("Muslim: Read Quran Online, Hadith, Azkar & Prayer Times", "Muslim"),
    ).toBe("Muslim: Read Quran Online, Hadith, Azkar & Prayer Times");
    expect(addBrandOnce("مسلم: القرآن الكريم والحديث والأذكار", "مسلم")).toBe(
      "مسلم: القرآن الكريم والحديث والأذكار",
    );
  });
});

describe("sitemap", () => {
  const entries = getSitemapEntries();
  const urls = entries.map((entry) => entry.url);

  it("contains all core routes in both locales", () => {
    for (const locale of ["ar", "en"]) {
      for (const route of [
        "/",
        "/read-quran",
        "/read-hadith",
        "/listen-quran",
        "/radios",
        "/azkar",
        "/prayer-times",
        "/search-ayah",
        "/recitation",
        "/about",
        "/privacy",
        "/sources",
      ]) {
        expect(urls).toContain(localizedUrl(locale as "ar" | "en", route));
      }
    }
  });

  it("contains dynamic content routes in both locales", () => {
    for (const locale of ["ar", "en"] as const) {
      expect(urls).toContain(localizedUrl(locale, "/read-quran/surah/1"));
      expect(urls).toContain(localizedUrl(locale, "/read-quran/surah/114"));
      expect(urls).toContain(localizedUrl(locale, "/read-quran/juz/1"));
      expect(urls).toContain(localizedUrl(locale, "/read-quran/juz/30"));
      expect(urls).toContain(localizedUrl(locale, "/read-hadith/book/sahih-bukhari"));
      expect(urls).toContain(
        localizedUrl(locale, "/read-hadith/book/sahih-bukhari/chapter/1"),
      );
      expect(urls).toContain(
        localizedUrl(locale, `/listen-quran/reciter/${DEFAULT_EDITION_ID}`),
      );
      expect(urls).toContain(localizedUrl(locale, "/azkar/category/27"));
      expect(urls).toContain(localizedUrl(locale, "/azkar/parent/daily"));
    }
  });

  it("includes indexed hadith chapters but omits reciter-surah pages for now", () => {
    expect(
      urls.some((url) => /\/read-hadith\/book\/sahih-muslim\/chapter\/\d+$/.test(url)),
    ).toBe(true);
    expect(urls.some((url) => /\/listen-quran\/reciter\/[^/]+\/\d+$/.test(url))).toBe(
      false,
    );
  });

  it("renders a valid urlset", () => {
    const xml = renderUrlset(entries);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<urlset");
    expect(xml).toContain('hreflang="ar"');
    expect(xml).toContain('hreflang="x-default"');
  });

  it("uses real source dates for lastmod and omits unknown dates", () => {
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

    // Hadith data has a real generatedAt date.
    expect(
      byUrl
        .get(localizedUrl("en", "/read-hadith/book/sahih-bukhari"))
        ?.lastModified?.toISOString(),
    ).toBe("2026-12-14T00:00:00.000Z");
    expect(
      byUrl
        .get(localizedUrl("en", "/read-hadith/book/sahih-bukhari/chapter/1"))
        ?.lastModified?.toISOString(),
    ).toBe("2026-12-14T00:00:00.000Z");

    // Reciter catalog has a real generatedAt timestamp.
    expect(
      byUrl.get(localizedUrl("en", "/listen-quran"))?.lastModified?.toISOString(),
    ).toBe("2026-11-30T13:32:38.423Z");
    expect(
      byUrl
        .get(localizedUrl("en", `/listen-quran/reciter/${DEFAULT_EDITION_ID}`))
        ?.lastModified?.toISOString(),
    ).toBe("2026-11-30T13:32:38.423Z");

    // No real source date: lastmod is omitted from both entries and XML.
    const surahUrl = localizedUrl("en", "/read-quran/surah/1");
    expect(byUrl.get(surahUrl)?.lastModified).toBeUndefined();
    const xml = renderUrlset(entries.filter((entry) => entry.url === surahUrl));
    expect(xml).not.toContain("<lastmod>");
  });

  it("declares hreflang alternates for every entry", () => {
    for (const entry of entries) {
      expect(entry.alternates).toEqual(
        expect.objectContaining({
          ar: expect.stringContaining("/ar"),
          en: expect.stringContaining("/en"),
          "x-default": expect.stringContaining("/ar"),
        }),
      );
    }
  });

  it("does not expose private pages", () => {
    for (const locale of ["ar", "en"]) {
      expect(urls).not.toContain(localizedUrl(locale as "ar" | "en", "/saved-ayahs"));
      expect(urls).not.toContain(localizedUrl(locale as "ar" | "en", "/favourites"));
      expect(urls).not.toContain(localizedUrl(locale as "ar" | "en", "/sadaqat"));
      expect(urls).not.toContain(
        localizedUrl(locale as "ar" | "en", "/recitation/history"),
      );
    }
  });
});

describe("site URL helper", () => {
  it("builds absolute URLs from the single configured origin", () => {
    expect(absoluteSiteUrl("/read-quran")).toBe(`${SITE_URL}/read-quran`);
    expect(absoluteSiteUrl("images/og-image.png")).toBe(
      `${SITE_URL}/images/og-image.png`,
    );
    expect(absoluteSiteUrl("/")).toBe(SITE_URL);
  });
});

describe("robots", () => {
  it("points to the sitemap and blocks API and reciter-surah combinations", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    const wildcardRule = rules.find((rule) => rule.userAgent === "*");

    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(wildcardRule?.disallow).toEqual([
      "/api/",
      "/ar/listen-quran/reciter/*/*",
      "/en/listen-quran/reciter/*/*",
    ]);
    expect(wildcardRule?.disallow).not.toContain("/*/sadaqat");
    expect(wildcardRule?.disallow).not.toContain("/*/recitation");
  });
});

describe("manifest", () => {
  it("describes an installable app", () => {
    const result = buildManifest();

    expect(result.name).toContain("Muslim");
    expect(result.short_name).toBe("Muslim");
    expect(result.start_url).toBe("/");
    expect(result.display).toBe("standalone");
    expect(result.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192" }),
        expect.objectContaining({ sizes: "512x512", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );
  });

  it("follows the theme, defaulting to dark for the installed app", () => {
    const lightGold = buildManifest({ theme: "light", palette: "gold" });
    const darkGold = buildManifest({ theme: "dark", palette: "gold" });
    const darkTeal = buildManifest({ theme: "dark", palette: "teal" });
    const noTheme = buildManifest({ palette: "gold" });

    expect(lightGold.theme_color).toBe("hsl(38 35% 96%)");
    expect(darkGold.theme_color).toBe("hsl(38 38% 9%)");
    expect(darkTeal.theme_color).toBe("hsl(174 38% 9%)");
    expect(lightGold.background_color).toBe(lightGold.theme_color);
    // Android bakes this at manifest refresh time; without a theme cookie a
    // light strip would sit under a possibly dark app, so default to dark.
    expect(noTheme.theme_color).toBe(darkGold.theme_color);
  });
});
