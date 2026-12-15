#!/usr/bin/env node

/**
 * Verifies that every indexable public page has a unique title, no raw
 * placeholders, and includes the brand exactly once.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

function loadTs(file) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const mod = { exports: {} };
  new Function("exports", "module", js)(mod.exports, mod);
  return mod.exports;
}

const en = readJson("locales/en/seo.json");
const ar = readJson("locales/ar/seo.json");
const { surahNames } = loadTs("constants/quranData.ts");
const azkarAr = readJson("data/azkar/ar.json").categories;
const azkarEn = readJson("data/azkar/en.json").categories;
const azkarLayout = readJson("data/azkar/layout.json");
const { hadithBooks } = loadTs("constants/hadithData.ts");
const mp3quranIndex = readJson("data/audio/mp3quran-index.json");
const mp3quranCatalog = readJson("public/data/listenQuran/mp3quran-catalog.json");
const reciterRegistry = readJson("data/audio/reciter-registry.json");
const chaptersIndex = readJson("data/hadith/chapters.json");
const listenEditions = mp3quranCatalog.editions;

const reciterByMp3quranId = new Map();
for (const reciter of reciterRegistry.reciters) {
  for (const id of reciter.sources.mp3quran) reciterByMp3quranId.set(Number(id), reciter);
}

function addBrandOnce(title, brand) {
  const cleaned = title.trim();
  if (!cleaned) return brand;
  if (
    cleaned === brand ||
    cleaned.startsWith(`${brand}:`) ||
    cleaned.startsWith(`${brand} `) ||
    cleaned.endsWith(` ${brand}`) ||
    cleaned.includes(` | ${brand}`) ||
    cleaned.includes(` - ${brand}`)
  ) {
    return cleaned;
  }
  return `${cleaned} | ${brand}`;
}

function fill(template, params) {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing placeholder {{${key}}} in "${template}"`);
    }
    return String(value);
  });
}

function editionLabel(edition, locale) {
  const rewaya = locale === "ar" ? edition.rewayaAr : edition.rewayaEn;
  const style = locale === "ar" ? edition.styleAr : edition.styleEn;
  const base = [rewaya, style].filter(Boolean).join(" — ");
  const reciterKey = edition.id.split(".")[1] ?? edition.id;
  const duplicateCount = listenEditions.filter(
    (item) =>
      (item.id.split(".")[1] ?? item.id) === reciterKey &&
      item.rewayaEn === edition.rewayaEn &&
      item.styleEn === edition.styleEn,
  ).length;
  return duplicateCount > 1 ? `${base} (${edition.id})` : base;
}

function reciterNameForEdition(edition, locale) {
  const reciterId = Number(edition.id.split(".")[1]);
  const reciter = reciterByMp3quranId.get(reciterId);
  return (
    (reciter && (locale === "ar" ? reciter.nameAr : reciter.nameEn)) ||
    (locale === "ar" ? edition.nameAr : edition.nameEn)
  );
}

const staticRoutes = [
  ["/read-quran", "readQuran"],
  ["/read-hadith", "readHadith"],
  ["/listen-quran", "listenQuran"],
  ["/radios", "radios"],
  ["/names-of-allah", "namesOfAllah"],
  ["/azkar", "azkar"],
  ["/prayer-times", "prayerTimes"],
  ["/qibla", "qibla"],
  ["/tasbeeh", "tasbeeh"],
  ["/search-ayah", "searchAyah"],
  ["/generate-ayah-image", "generateAyahImage"],
  ["/recitation", "recitation"],
  ["/sadaqa-garya", "sadaqaGarya"],
];

const titles = new Map();
const violations = [];

function addTitle(route, title, locale) {
  const brand = locale === "ar" ? ar.site.name : en.site.name;
  if (/\{\{|\}\}/.test(title)) {
    violations.push(`${route}: raw placeholder in title: ${title}`);
  }
  const hasBrandSuffix = title.endsWith(` | ${brand}`);
  const hasBrandPrefix = title.startsWith(`${brand}:`) || title === brand;
  if (!hasBrandSuffix && !hasBrandPrefix) {
    violations.push(`${route}: missing brand in title: ${title}`);
  }
  if (
    title.split(` | ${brand}`).length - 1 > 1 ||
    (hasBrandPrefix && hasBrandSuffix)
  ) {
    violations.push(`${route}: brand appears more than once: ${title}`);
  }
  const existing = titles.get(title);
  if (existing) {
    violations.push(`duplicate title "${title}" on ${existing} and ${route}`);
  } else {
    titles.set(title, route);
  }
}

for (const locale of ["en", "ar"]) {
  const seo = locale === "ar" ? ar : en;
  const brand = seo.site.name;

  addTitle(`/${locale}`, seo.home.title, locale);

  for (const [route, key] of staticRoutes) {
    const title = addBrandOnce(fill(seo[key].title, {}), brand);
    addTitle(`/${locale}${route}`, title, locale);
  }

  for (const surah of surahNames) {
    const name = locale === "ar" ? surah.ar : surah.en;
    addTitle(
      `/${locale}/read-quran/surah/${surah.number}`,
      addBrandOnce(fill(seo.surah.title, { name }), brand),
      locale,
    );
  }

  for (let juz = 1; juz <= 30; juz += 1) {
    addTitle(
      `/${locale}/read-quran/juz/${juz}`,
      addBrandOnce(fill(seo.juz.title, { number: juz }), brand),
      locale,
    );
  }

  for (const book of hadithBooks) {
    const bookName = locale === "ar" ? book.name_ar : book.name_en;
    addTitle(
      `/${locale}/read-hadith/book/${book.slug}`,
      addBrandOnce(fill(seo.hadithBook.title, { name: bookName }), brand),
      locale,
    );

    for (const chapter of chaptersIndex.books[book.slug] ?? []) {
      const chapterName =
        locale === "ar" ? chapter.chapterArabic : chapter.chapterEnglish;
      addTitle(
        `/${locale}/read-hadith/book/${book.slug}/chapter/${chapter.chapterNumber}`,
        addBrandOnce(
          fill(seo.hadithChapter.title, {
            book: bookName,
            chapter: chapterName,
          }),
          brand,
        ),
        locale,
      );
    }
  }

  for (const edition of listenEditions) {
    const name = reciterNameForEdition(edition, locale);
    const editionName = editionLabel(edition, locale);
    addTitle(
      `/${locale}/listen-quran/reciter/${edition.id}`,
      addBrandOnce(fill(seo.reciter.title, { name, edition: editionName }), brand),
      locale,
    );

    for (const surahNumber of edition.surahList ?? []) {
      const surah = surahNames[surahNumber - 1];
      if (!surah) continue;
      const surahName = locale === "ar" ? surah.ar : surah.en;
      addTitle(
        `/${locale}/listen-quran/reciter/${edition.id}/${surahNumber}`,
        addBrandOnce(
          fill(seo.reciterSurah.title, {
            surah: surahName,
            reciter: name,
            edition: editionName,
          }),
          brand,
        ),
        locale,
      );
    }
  }

  for (const parent of azkarLayout.parents) {
    const name = locale === "ar" ? parent.title.ar : parent.title.en;
    addTitle(
      `/${locale}/azkar/parent/${parent.id}`,
      addBrandOnce(fill(seo.azkarParent.title, { name }), brand),
      locale,
    );
  }

  for (const categoryId of Object.keys(azkarAr)) {
    const name =
      locale === "ar"
        ? (azkarAr[categoryId]?.title ?? azkarEn[categoryId]?.title)
        : (azkarEn[categoryId]?.title ?? azkarAr[categoryId]?.title);
    addTitle(
      `/${locale}/azkar/category/${categoryId}`,
      addBrandOnce(fill(seo.azkarCategory.title, { name }), brand),
      locale,
    );
  }
}

if (violations.length > 0) {
  console.error(`SEO title check: ${violations.length} violation(s)\n`);
  for (const violation of violations.slice(0, 50)) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(`SEO title check: OK (${titles.size} unique indexable titles)`);
