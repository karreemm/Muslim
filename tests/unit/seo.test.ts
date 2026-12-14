// @vitest-environment node

import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { buildManifest } from "@/lib/manifest";
import { SITE_URL, addBrandOnce, createMetadata, localizedUrl } from "@/lib/seo";
import {
  SITEMAP_IDS,
  getCoreSitemapEntries,
  getListenSurahEntriesSlice,
  renderSitemapIndex,
} from "@/lib/seo/sitemap";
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
  const entries = getCoreSitemapEntries(new Date("2026-12-14"));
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
        localizedUrl(locale, `/listen-quran/reciter/${DEFAULT_EDITION_ID}`),
      );
      expect(urls).toContain(localizedUrl(locale, "/azkar/category/morning_azkar"));
    }
  });

  it("includes listen reciter-surah pages in split sitemap chunks", () => {
    const listenEntries = getListenSurahEntriesSlice(0, 200);
    expect(listenEntries.length).toBe(200);
    expect(
      listenEntries.some((entry) =>
        /\/listen-quran\/reciter\/[^/]+\/\d+$/.test(entry.url),
      ),
    ).toBe(true);
    expect(listenEntries[0].alternates).toEqual(
      expect.objectContaining({
        ar: expect.stringContaining("/ar/listen-quran/reciter/"),
        en: expect.stringContaining("/en/listen-quran/reciter/"),
      }),
    );
  });

  it("renders a sitemap index pointing at every chunk", () => {
    const index = renderSitemapIndex();
    expect(index).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    for (const id of SITEMAP_IDS) {
      expect(index).toContain(`${SITE_URL}/sitemaps/${id}/sitemap.xml`);
    }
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
  it("points to the sitemap and blocks private/API routes in every locale", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

    expect(result.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(rules[0].disallow).toEqual(
      expect.arrayContaining(["/api/", "/*/sadaqat", "/*/saved-ayahs", "/*/favourites"]),
    );
    expect(rules[0].disallow).toContain("/*/recitation/history");
    expect(rules[0].disallow).not.toContain("/*/recitation");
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
