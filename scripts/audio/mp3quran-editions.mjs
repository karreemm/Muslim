#!/usr/bin/env node
/**
 * Builds the mp3Quran edition catalogue for the Listen mode.
 *
 * Fetches the provider's Arabic and English catalogues, normalises each edition
 * into a rewaya + style pair, and writes a review CSV. The CSV is the editable
 * source of truth for names, rewayat, and styles; an existing file is preserved
 * unless --force is passed.
 *
 *   node scripts/audio/mp3quran-editions.mjs
 *   node scripts/audio/mp3quran-editions.mjs --force
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const API_BASE = "https://mp3quran.net/api/v3";
const CSV_PATH = path.join(ROOT, "data/audio/mp3quran-editions.template.csv");

const REWAYAT = {
  1: ["حفص عن عاصم", "Hafs 'an 'Asim"],
  2: ["ورش عن نافع", "Warsh 'an Nafi'"],
  3: ["خلف عن حمزة", "Khalaf 'an Hamzah"],
  4: ["البزي عن ابن كثير", "Al-Bazzi 'an Ibn Kathir"],
  5: ["قالون عن نافع", "Qalun 'an Nafi'"],
  6: ["قنبل عن ابن كثير", "Qunbul 'an Ibn Kathir"],
  7: ["السوسي عن أبي عمرو", "As-Susi 'an Abi 'Amr"],
  8: ["قالون من طريق أبي نشيط", "Qalun from Abi Nashit"],
  9: ["يعقوب الحضرمي بروايتي رويس وروح", "Ya'qub al-Hadrami (Ruways & Rawh)"],
  10: ["ورش عن نافع من طريق الأصبهاني", "Warsh from Al-Asbahani"],
  11: ["البزي وقنبل عن ابن كثير", "Al-Bazzi & Qunbul 'an Ibn Kathir"],
  12: ["الدوري عن الكسائي", "Ad-Duri 'an Al-Kisa'i"],
  13: ["الدوري عن أبي عمرو", "Ad-Duri 'an Abi 'Amr"],
  15: ["شعبة عن عاصم", "Shu'bah 'an 'Asim"],
  16: ["ابن ذكوان عن ابن عامر", "Ibn Dhakwan 'an Ibn 'Amir"],
  18: ["ورش عن نافع من طريق الأزرق", "Warsh from Al-Azraq"],
  19: ["هشام عن أبي عامر", "Hisham 'an Abi 'Amir"],
  20: ["ابن جماز عن أبي جعفر", "Ibn Jammaz 'an Abi Ja'far"],
};

const STYLES = {
  murattal: ["مرتل", "Murattal"],
  mujawwad: ["مجود", "Mujawwad"],
  muallim: ["معلم", "Mu'allim"],
  special: ["تلاوة مميزة", "Special recitation"],
  archive: ["أرشيف", "Archive recording"],
  other: ["غير محدد", "Unspecified"],
};

/**
 * Reciters excluded from the Listen catalogue by product decision (female
 * reciters highlighted in the review sheet). Keep this list in sync with
 * `apply-mp3quran-editions.mjs` so a regeneration cannot reintroduce them.
 */
const EXCLUDED_RECITER_IDS = new Set([183, 184, 185]);

function parseArgs(argv) {
  return { force: argv.includes("--force") };
}

async function getJson(pathname) {
  const response = await fetch(`${API_BASE}${pathname}`, {
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    throw new Error(`${pathname} failed: ${response.status}`);
  }
  return response.json();
}

function classifyStyle(providerName) {
  if (providerName.includes("المجود")) return "mujawwad";
  if (providerName.includes("المعلم")) return "muallim";
  if (providerName.includes("تلاوة مميزة")) return "special";
  if (providerName.includes("تسجيل عام")) return "archive";
  if (providerName.includes("مرتل")) return "murattal";
  return "other";
}

function qualifiers(providerName) {
  const parts = providerName.split(/\s+-\s+/);
  const skip = new Set(["المصحف المجود", "المصحف المعلم", "تلاوة مميزة", "مرتل"]);
  return parts
    .slice(1)
    .map((part) => part.trim())
    .filter(
      (part) =>
        part && !skip.has(part) && !part.includes("المجود") && !part.includes("المعلم"),
    )
    .filter((part) => !part.includes("تسجيل عام"))
    .join(" | ");
}

function csvCell(value) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(rows, columns) {
  const lines = [columns.join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => csvCell(row[column])).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

async function main() {
  const { force } = parseArgs(process.argv.slice(2));

  if (existsSync(CSV_PATH) && !force) {
    console.log(`Keeping the existing review file: ${path.relative(ROOT, CSV_PATH)}`);
    console.log("Pass --force to regenerate it.");
    return;
  }

  const [arabic, english] = await Promise.all([
    getJson("/reciters?language=ar"),
    getJson("/reciters?language=eng"),
  ]);

  const englishById = new Map(english.reciters.map((reciter) => [reciter.id, reciter]));

  const rows = [];
  let missingEnglish = 0;
  let excluded = 0;

  for (const reciter of arabic.reciters) {
    if (EXCLUDED_RECITER_IDS.has(reciter.id)) {
      excluded += reciter.moshaf?.length ?? 0;
      continue;
    }
    const englishReciter = englishById.get(reciter.id);
    const nameEn = englishReciter?.name?.trim() || reciter.name;
    if (!englishReciter) missingEnglish += 1;

    for (const edition of reciter.moshaf ?? []) {
      const providerNameAr = edition.name.trim();
      const providerNameEn =
        englishReciter?.moshaf?.find((item) => item.id === edition.id)?.name?.trim() ??
        "";
      const rewaya = REWAYAT[edition.rewaya_id] ?? ["غير محدد", "Unspecified"];
      const styleKey = classifyStyle(providerNameAr);
      const style = STYLES[styleKey];
      const surahList = String(edition.surah_list ?? "")
        .split(",")
        .map((value) => Number.parseInt(value, 10))
        .filter((value) => Number.isInteger(value) && value >= 1 && value <= 114);

      const notes = [];
      if (surahList.length !== 114) notes.push(`incomplete: ${surahList.length} surahs`);
      if (edition.surah_total !== undefined && edition.surah_total !== surahList.length) {
        notes.push(`provider total ${edition.surah_total} != list ${surahList.length}`);
      }
      const qualifier = qualifiers(providerNameAr);
      if (qualifier) notes.push(`qualifier: ${qualifier}`);
      if (!providerNameEn) notes.push("no English provider name");

      rows.push({
        editionId: `mp3quran.${reciter.id}.${edition.id}`,
        reciterId: reciter.id,
        moshafId: edition.id,
        reciterNameAr: reciter.name.trim(),
        reciterNameEn: nameEn,
        rewayaId: edition.rewaya_id,
        rewayaAr: rewaya[0],
        rewayaEn: rewaya[1],
        styleAr: style[0],
        styleEn: style[1],
        providerNameAr,
        providerNameEn,
        server: edition.server,
        surahTotal: surahList.length,
        status: "derived",
        notes: notes.join("; "),
        surahList,
      });
    }
  }

  rows.sort(
    (a, b) => a.reciterNameEn.localeCompare(b.reciterNameEn) || a.moshafId - b.moshafId,
  );

  const columns = [
    "editionId",
    "reciterId",
    "moshafId",
    "reciterNameAr",
    "reciterNameEn",
    "rewayaId",
    "rewayaAr",
    "rewayaEn",
    "styleAr",
    "styleEn",
    "providerNameAr",
    "providerNameEn",
    "server",
    "surahTotal",
    "status",
    "notes",
  ];

  await mkdir(path.dirname(CSV_PATH), { recursive: true });
  await writeFile(CSV_PATH, toCsv(rows, columns), "utf8");

  const rewayaCount = new Set(rows.map((row) => row.rewayaId)).size;
  const styleCount = new Set(rows.map((row) => row.styleAr)).size;
  const incomplete = rows.filter((row) => row.surahTotal < 114).length;
  const multi = new Set(rows.map((row) => row.reciterId)).size;

  console.log(`Reciters: ${arabic.reciters.length - EXCLUDED_RECITER_IDS.size}`);
  console.log(`Editions: ${rows.length} (${multi} reciters)`);
  console.log(`Rewayat: ${rewayaCount}`);
  console.log(`Styles: ${styleCount}`);
  console.log(`Incomplete editions: ${incomplete}`);
  console.log(`Excluded editions (female reciters): ${excluded}`);
  console.log(`Missing English reciter names: ${missingEnglish}`);
  console.log(`Wrote ${path.relative(ROOT, CSV_PATH)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
