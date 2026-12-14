import { hadithBooks } from "@/constants/hadithData";
import { AzkarCategories } from "@/constants/azkarData";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import mp3quranCatalog from "@/public/data/listenQuran/mp3quran-catalog.json";
import { getHadithEnv } from "@/lib/env";
import { locales, type Locale } from "@/lib/i18n";
import { localizedUrl } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type ChangeFrequency = "weekly" | "monthly";

export type SitemapEntry = {
  url: string;
  lastModified: Date;
  changeFrequency: ChangeFrequency;
  priority: number;
  alternates: Record<string, string>;
};

type RouteEntry = {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
};

type ListenCatalogEdition = {
  id: string;
  surahList: number[];
};

const LISTEN_CHUNK_SIZE = 20000;

const staticRoutes: RouteEntry[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/read-quran", priority: 0.9, changeFrequency: "weekly" },
  { path: "/read-hadith", priority: 0.9, changeFrequency: "weekly" },
  { path: "/listen-quran", priority: 0.9, changeFrequency: "weekly" },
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
];

export const SITE_UPDATED_AT =
  process.env.NEXT_PUBLIC_SITE_UPDATED_AT || "2026-12-14";

const listenEditions = mp3quranCatalog.editions as ListenCatalogEdition[];

export function getSitemapLastModified(): Date {
  return new Date(SITE_UPDATED_AT);
}

function alternatesFor(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(
      locales.map((locale) => [locale, localizedUrl(locale, path)]),
    ),
    "x-default": localizedUrl("ar", path),
  };
}

export function localizedEntries(
  path: string,
  priority: number,
  changeFrequency: ChangeFrequency,
  lastModified: Date,
): SitemapEntry[] {
  const languages = alternatesFor(path);

  return locales.map((locale: Locale) => ({
    url: localizedUrl(locale, path),
    lastModified,
    changeFrequency,
    priority,
    alternates: languages,
  }));
}

export function getCoreSitemapEntries(
  lastModified = getSitemapLastModified(),
): SitemapEntry[] {
  return [
    ...staticRoutes.flatMap(({ path, priority, changeFrequency }) =>
      localizedEntries(path, priority, changeFrequency, lastModified),
    ),
    ...Array.from({ length: 114 }, (_, index) =>
      localizedEntries(
        `/read-quran/surah/${index + 1}`,
        0.7,
        "monthly",
        lastModified,
      ),
    ).flat(),
    ...Array.from({ length: 30 }, (_, index) =>
      localizedEntries(
        `/read-quran/juz/${index + 1}`,
        0.6,
        "monthly",
        lastModified,
      ),
    ).flat(),
    ...hadithBooks.flatMap((book) =>
      localizedEntries(
        `/read-hadith/book/${book.slug}`,
        0.6,
        "monthly",
        lastModified,
      ),
    ),
    ...mp3quranIndex.editions.flatMap((edition) =>
      localizedEntries(
        `/listen-quran/reciter/${edition.id}`,
        0.6,
        "monthly",
        lastModified,
      ),
    ),
    ...AzkarCategories.flatMap((category) =>
      localizedEntries(
        `/azkar/category/${category.id}`,
        0.6,
        "monthly",
        lastModified,
      ),
    ),
  ];
}

function getListenSurahEntryCount() {
  return (
    listenEditions.reduce(
      (total, edition) => total + edition.surahList.length,
      0,
    ) * locales.length
  );
}

export function getListenSurahEntriesSlice(
  start: number,
  end: number,
  lastModified = getSitemapLastModified(),
): SitemapEntry[] {
  if (start >= end) return [];

  const entries: SitemapEntry[] = [];
  let index = 0;

  for (const edition of listenEditions) {
    const surahs = [...edition.surahList].sort((a, b) => a - b);
    for (const surah of surahs) {
      const path = `/listen-quran/reciter/${edition.id}/${surah}`;
      const localized = localizedEntries(path, 0.5, "monthly", lastModified);
      for (const entry of localized) {
        if (index >= start && index < end) entries.push(entry);
        index += 1;
      }
      if (index >= end) return entries;
    }
  }

  return entries;
}

const listenChunkCount = Math.max(
  1,
  Math.ceil(getListenSurahEntryCount() / LISTEN_CHUNK_SIZE),
);

export const SITEMAP_IDS = [
  "core",
  ...Array.from({ length: listenChunkCount }, (_, index) => `listen-${index}`),
];

const HADITH_CHAPTERS_REVALIDATE_SECONDS = 60 * 60 * 24;

async function fetchBookChapterNumbers(bookSlug: string): Promise<string[]> {
  const { HADITH_API_BASE_URL, HADITH_API_KEY } = getHadithEnv();
  const base = HADITH_API_BASE_URL.replace(/\/+$/, "");
  const numbers = new Set<string>();
  let page = 1;
  let lastPage = 1;

  do {
    const url = new URL(`${base}/${encodeURIComponent(bookSlug)}/chapters`);
    url.searchParams.set("apiKey", HADITH_API_KEY);
    url.searchParams.set("paginate", "100");
    url.searchParams.set("page", String(page));

    const response = await fetch(url, {
      next: { revalidate: HADITH_CHAPTERS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(8_000),
      headers: {
        Accept: "application/json",
        "x-api-key": HADITH_API_KEY,
        apikey: HADITH_API_KEY,
        Authorization: `Bearer ${HADITH_API_KEY}`,
      },
    });

    if (!response.ok) break;

    const payload = (await response.json()) as {
      chapters?:
        | Array<{ chapterNumber?: string | number }>
        | {
            data?: Array<{ chapterNumber?: string | number }>;
            last_page?: number;
          };
    };

    const paginated = payload.chapters;
    const rows = Array.isArray(paginated)
      ? paginated
      : Array.isArray(paginated?.data)
        ? paginated.data
        : [];
    const nextLastPage =
      !Array.isArray(paginated) && typeof paginated?.last_page === "number"
        ? paginated.last_page
        : 1;

    for (const row of rows) {
      const value = String(row.chapterNumber ?? "").trim();
      if (value) numbers.add(value);
    }

    lastPage = Math.max(1, nextLastPage);
    page += 1;
  } while (page <= lastPage && page <= 500);

  return [...numbers];
}

export async function getHadithChapterEntries(
  lastModified = getSitemapLastModified(),
): Promise<SitemapEntry[]> {
  const entries: SitemapEntry[] = [];

  for (const book of hadithBooks) {
    let chapterNumbers: string[] = [];
    try {
      chapterNumbers = await fetchBookChapterNumbers(book.slug);
    } catch {
      // Never fail the sitemap build when the upstream Hadith API is missing
      // or unavailable; those URLs can be added on a later build.
      chapterNumbers = [];
    }

    for (const chapterNumber of chapterNumbers) {
      entries.push(
        ...localizedEntries(
          `/read-hadith/book/${book.slug}/chapter/${chapterNumber}`,
          0.5,
          "monthly",
          lastModified,
        ),
      );
    }
  }

  return entries;
}

export async function getSitemapChunk(
  id: string,
): Promise<SitemapEntry[] | null> {
  const lastModified = getSitemapLastModified();

  if (id === "core") {
    const core = getCoreSitemapEntries(lastModified);
    const chapters = await getHadithChapterEntries(lastModified);
    return [...core, ...chapters];
  }

  const match = /^listen-(\d+)$/.exec(id);
  if (!match) return null;

  const chunkIndex = Number(match[1]);
  if (chunkIndex < 0 || chunkIndex >= listenChunkCount) return null;

  const start = chunkIndex * LISTEN_CHUNK_SIZE;
  const end = start + LISTEN_CHUNK_SIZE;
  return getListenSurahEntriesSlice(start, end, lastModified);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderSitemapIndex(
  ids: readonly string[] = SITEMAP_IDS,
  lastModified = getSitemapLastModified(),
): string {
  const entries = ids
    .map(
      (id) =>
        `<sitemap><loc>${escapeXml(
          `${SITE_URL}/sitemaps/${id}/sitemap.xml`,
        )}</loc><lastmod>${lastModified.toISOString()}</lastmod></sitemap>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`;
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
      return `<url><loc>${escapeXml(entry.url)}</loc><lastmod>${entry.lastModified.toISOString()}</lastmod><changefreq>${
        entry.changeFrequency
      }</changefreq><priority>${entry.priority.toFixed(
        1,
      )}</priority>${alternates}</url>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`;
}
