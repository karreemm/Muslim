#!/usr/bin/env node
/**
 * Turns the reviewed mp3Quran CSV into the Listen catalogue JSON.
 *
 * The CSV is the source of truth for reciter names, rewayat, and styles. The
 * provider API supplies the per-edition surah list, which the CSV does not
 * carry. A local provider snapshot is used when the API cannot be reached.
 *
 *   node scripts/audio/apply-mp3quran-editions.mjs
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CSV_PATH = path.join(ROOT, "data/audio/mp3quran-editions.template.csv");
const JSON_PATH = path.join(ROOT, "public/data/listenQuran/mp3quran-catalog.json");
const INDEX_PATH = path.join(ROOT, "data/audio/mp3quran-index.json");
const SNAPSHOT_PATH = JSON_PATH;
const API_URL = "https://mp3quran.net/api/v3/reciters?language=ar";

const EXCLUDED_RECITER_IDS = new Set(["183", "184", "185"]);

const STYLE_KEYS = new Map([
  ["مرتل", "murattal"],
  ["مجود", "mujawwad"],
  ["معلم", "muallim"],
  ["تلاوة مميزة", "special"],
  ["أرشيف", "archive"],
]);

const STYLE_ORDER = ["murattal", "mujawwad", "muallim", "special", "archive", "other"];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((value) => value.trim() !== ""));
}

function styleKey(styleAr, styleEn) {
  const mapped = STYLE_KEYS.get(styleAr.trim());
  if (mapped) return mapped;
  const slug = styleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "other";
}

function parseSurahList(value) {
  return String(value ?? "")
    .split(",")
    .map((entry) => Number.parseInt(entry, 10))
    .filter((entry) => Number.isInteger(entry) && entry >= 1 && entry <= 114);
}

async function loadProviderMoshaf() {
  try {
    const response = await fetch(API_URL, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const data = await response.json();
    const map = new Map();
    for (const reciter of data.reciters ?? []) {
      for (const moshaf of reciter.moshaf ?? []) {
        map.set(`${reciter.id}.${moshaf.id}`, moshaf);
      }
    }
    console.log(`Provider API: ${map.size} editions`);
    return map;
  } catch (error) {
    console.warn(
      `Provider API unavailable (${error.message}); using the local snapshot.`,
    );
    const snapshot = JSON.parse(await readFile(SNAPSHOT_PATH, "utf8"));
    const map = new Map();
    for (const edition of snapshot.editions ?? []) {
      map.set(`${edition.reciterId}.${edition.moshafId}`, {
        id: Number(edition.moshafId),
        server: edition.server,
        surah_list: (edition.surahList ?? []).join(","),
      });
    }
    console.log(`Snapshot: ${map.size} editions`);
    return map;
  }
}

async function main() {
  const csvText = await readFile(CSV_PATH, "utf8");
  const rows = parseCsv(csvText);
  const header = rows[0];
  const records = rows
    .slice(1)
    .map((row) =>
      Object.fromEntries(header.map((key, index) => [key, row[index] ?? ""])),
    );

  if (records.length === 0) {
    throw new Error("The review CSV is empty.");
  }

  const excluded = records.filter((record) =>
    EXCLUDED_RECITER_IDS.has(String(record.reciterId)),
  );
  if (excluded.length > 0) {
    throw new Error(
      `The review CSV still contains excluded reciters: ${[...new Set(excluded.map((record) => record.reciterId))].join(", ")}`,
    );
  }

  const providerMoshaf = await loadProviderMoshaf();
  const editions = [];
  const problems = [];

  for (const record of records) {
    const key = `${record.reciterId}.${record.moshafId}`;
    const moshaf = providerMoshaf.get(key);
    if (!moshaf) {
      problems.push(`${record.editionId}: not found in the provider catalogue`);
      continue;
    }

    const surahList = parseSurahList(moshaf.surah_list);
    const expected = Number.parseInt(record.surahTotal, 10);
    if (Number.isInteger(expected) && expected !== surahList.length) {
      problems.push(
        `${record.editionId}: CSV surahTotal ${expected} but provider lists ${surahList.length}`,
      );
    }
    if (record.server && moshaf.server && record.server !== moshaf.server) {
      problems.push(`${record.editionId}: server changed since review`);
    }

    editions.push({
      id: record.editionId,
      reciterId: Number.parseInt(record.reciterId, 10),
      moshafId: Number.parseInt(record.moshafId, 10),
      nameAr: record.reciterNameAr.trim(),
      nameEn: record.reciterNameEn.trim(),
      rewayaId: Number.parseInt(record.rewayaId, 10),
      rewayaAr: record.rewayaAr.trim(),
      rewayaEn: record.rewayaEn.trim(),
      styleKey: styleKey(record.styleAr, record.styleEn),
      styleAr: record.styleAr.trim(),
      styleEn: record.styleEn.trim(),
      server: record.server.trim() || moshaf.server,
      surahTotal: surahList.length,
      surahList,
      status: record.status.trim() || "derived",
      notes: record.notes.trim(),
    });
  }

  for (const problem of problems) console.warn(`! ${problem}`);

  if (editions.length === 0) {
    throw new Error("No editions could be resolved; the CSV was not applied.");
  }

  const rewayat = [
    ...new Map(
      editions.map((edition) => [
        edition.rewayaId,
        {
          id: edition.rewayaId,
          nameAr: edition.rewayaAr,
          nameEn: edition.rewayaEn,
        },
      ]),
    ).values(),
  ].sort((a, b) => a.id - b.id);

  const styles = [
    ...new Map(
      editions.map((edition) => [
        edition.styleKey,
        {
          key: edition.styleKey,
          nameAr: edition.styleAr,
          nameEn: edition.styleEn,
        },
      ]),
    ).values(),
  ].sort((a, b) => STYLE_ORDER.indexOf(a.key) - STYLE_ORDER.indexOf(b.key));

  const catalog = {
    generatedAt: new Date().toISOString(),
    provider: "mp3Quran",
    audioBase: "https://mp3quran.net",
    excludedReciterIds: [...EXCLUDED_RECITER_IDS].map(Number),
    rewayat,
    styles,
    editions,
  };

  await writeFile(JSON_PATH, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");

  const index = {
    generatedAt: catalog.generatedAt,
    editions: editions.map((edition) => ({
      id: edition.id,
      nameAr: edition.nameAr,
      nameEn: edition.nameEn,
      rewayaAr: edition.rewayaAr,
      rewayaEn: edition.rewayaEn,
      styleAr: edition.styleAr,
      styleEn: edition.styleEn,
      server: edition.server,
      surahTotal: edition.surahTotal,
    })),
  };
  await writeFile(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`, "utf8");

  const reciters = new Set(editions.map((edition) => edition.reciterId)).size;
  const incomplete = editions.filter((edition) => edition.surahTotal < 114).length;

  console.log(`Editions: ${editions.length} (${reciters} reciters)`);
  console.log(`Rewayat: ${rewayat.length}, styles: ${styles.length}`);
  console.log(`Incomplete editions: ${incomplete}`);
  console.log(`Problems: ${problems.length}`);
  console.log(`Wrote ${path.relative(ROOT, JSON_PATH)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
