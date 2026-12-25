import { hadithBooks } from "@/constants/hadithData";
import {
  getAzkarCategorySummaries,
  getAzkarParents,
} from "@/lib/services/azkar/GetAzkar";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import chaptersData from "@/data/hadith/chapters.json";
import mp3quranCatalog from "@/public/data/listenQuran/mp3quran-catalog.json";
import { getIndexedHadithChapters } from "@/lib/hadith/chapterIndex";
import { tafsirBooks } from "@/lib/tafsir/books";
import { locales, type Locale } from "@/lib/i18n";
import { localizedUrl } from "@/lib/seo";

type ChangeFrequency = "weekly" | "monthly";

export type SitemapEntry = {
  url: string;
  /** Omitted when the source has no real modification date. */
  lastModified?: Date;
  changeFrequency: ChangeFrequency;
  priority: number;
  alternates: Record<string, string>;
};

export type SitemapDates = {
  hadithUpdatedAt?: Date;
  recitersUpdatedAt?: Date;
};

type RouteEntry = {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
  dateSource?: "hadith" | "reciters";
};

function parseSourceDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const HADITH_UPDATED_AT = parseSourceDate(chaptersData.generatedAt);
const RECITERS_UPDATED_AT = parseSourceDate(mp3quranCatalog.generatedAt);

const staticRoutes: RouteEntry[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/read-quran", priority: 0.9, changeFrequency: "weekly" },
  { path: "/read-tafsir", priority: 0.9, changeFrequency: "weekly" },
  {
    path: "/read-hadith",
    priority: 0.9,
    changeFrequency: "weekly",
    dateSource: "hadith",
  },
  {
    path: "/listen-quran",
    priority: 0.9,
    changeFrequency: "weekly",
    dateSource: "reciters",
  },
  { path: "/radios", priority: 0.8, changeFrequency: "weekly" },
  { path: "/names-of-allah", priority: 0.8, changeFrequency: "monthly" },
  { path: "/azkar", priority: 0.9, changeFrequency: "weekly" },
  { path: "/prayer-times", priority: 0.9, changeFrequency: "weekly" },
  { path: "/qibla", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tasbeeh", priority: 0.7, changeFrequency: "monthly" },
  { path: "/search-ayah", priority: 0.8, changeFrequency: "monthly" },
  { path: "/generate-ayah-image", priority: 0.7, changeFrequency: "monthly" },
  { path: "/recitation", priority: 0.8, changeFrequency: "monthly" },
  { path: "/sadaqa-garya", priority: 0.6, changeFrequency: "monthly" },
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
  { path: "/sources", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "monthly" },
];

function alternatesFor(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(locales.map((locale) => [locale, localizedUrl(locale, path)])),
    "x-default": localizedUrl("ar", path),
  };
}

export function localizedEntries(
  path: string,
  priority: number,
  changeFrequency: ChangeFrequency,
  lastModified?: Date,
): SitemapEntry[] {
  const languages = alternatesFor(path);

  return locales.map((locale: Locale) => ({
    url: localizedUrl(locale, path),
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
    alternates: languages,
  }));
}

/**
 * Builds the sitemap. `lastmod` is emitted only for groups with a real source
 * date: hadith data (`data/hadith/chapters.json`) and reciter data
 * (`mp3quran-catalog.json`). All other entries omit it.
 */
export function getSitemapEntries(dates: SitemapDates = {}): SitemapEntry[] {
  const hadithUpdatedAt = dates.hadithUpdatedAt ?? HADITH_UPDATED_AT;
  const recitersUpdatedAt = dates.recitersUpdatedAt ?? RECITERS_UPDATED_AT;

  return [
    ...staticRoutes.flatMap(({ path, priority, changeFrequency, dateSource }) =>
      localizedEntries(
        path,
        priority,
        changeFrequency,
        dateSource === "hadith"
          ? hadithUpdatedAt
          : dateSource === "reciters"
            ? recitersUpdatedAt
            : undefined,
      ),
    ),
    ...Array.from({ length: 114 }, (_, index) =>
      localizedEntries(`/read-quran/surah/${index + 1}`, 0.7, "monthly"),
    ).flat(),
    ...Array.from({ length: 30 }, (_, index) =>
      localizedEntries(`/read-quran/juz/${index + 1}`, 0.6, "monthly"),
    ).flat(),
    ...tafsirBooks.flatMap((book) => [
      ...localizedEntries(`/read-tafsir/book/${book.slug}`, 0.7, "monthly"),
      ...Array.from({ length: 114 }, (_, index) =>
        localizedEntries(
          `/read-tafsir/book/${book.slug}/surah/${index + 1}`,
          0.5,
          "monthly",
        ),
      ).flat(),
    ]),
    ...hadithBooks.flatMap((book) => [
      ...localizedEntries(
        `/read-hadith/book/${book.slug}`,
        0.6,
        "monthly",
        hadithUpdatedAt,
      ),
      ...getIndexedHadithChapters(book.slug).flatMap((chapter) =>
        localizedEntries(
          `/read-hadith/book/${book.slug}/chapter/${chapter.chapterNumber}`,
          0.5,
          "monthly",
          hadithUpdatedAt,
        ),
      ),
    ]),
    ...mp3quranIndex.editions.flatMap((edition) =>
      localizedEntries(
        `/listen-quran/reciter/${edition.id}`,
        0.6,
        "monthly",
        recitersUpdatedAt,
      ),
    ),
    ...getAzkarParents("en").flatMap((parent) =>
      localizedEntries(`/azkar/parent/${parent.id}`, 0.6, "monthly"),
    ),
    ...getAzkarCategorySummaries("en").flatMap((category) =>
      localizedEntries(`/azkar/category/${category.id}`, 0.6, "monthly"),
    ),
  ];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderUrlset(entries: readonly SitemapEntry[]): string {
  const urls = entries
    .map((entry) => {
      const alternates = Object.entries(entry.alternates)
        .map(
          ([hreflang, href]) =>
            `<xhtml:link rel="alternate" hreflang="${escapeXml(
              hreflang,
            )}" href="${escapeXml(href)}"/>`,
        )
        .join("");
      const lastMod = entry.lastModified
        ? `<lastmod>${entry.lastModified.toISOString()}</lastmod>`
        : "";
      return `<url><loc>${escapeXml(entry.url)}</loc>${lastMod}<changefreq>${
        entry.changeFrequency
      }</changefreq><priority>${entry.priority.toFixed(1)}</priority>${alternates}</url>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`;
}
