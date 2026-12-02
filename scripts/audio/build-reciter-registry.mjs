import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const EVERYAYAH_NAMES = path.join(ROOT, "data/audio/everyayah-names.json");
const MP3QURAN_CATALOG = path.join(ROOT, "public/data/listenQuran/mp3quran-catalog.json");
const RADIO_DATA = path.join(ROOT, "constants/radioStationsData.ts");
const REGISTRY = path.join(ROOT, "data/audio/reciter-registry.json");

const check = process.argv.includes("--check");
const radioReportArg = process.argv.indexOf("--radio-report");
const radioReport = radioReportArg >= 0 ? process.argv[radioReportArg + 1] : null;

const RADIO_ALIASES = new Map(
  [
    ["أحمد بن علي العجمي", "أحمد العجمي"],
    ["القارئ ياسين", "ياسين الجزائري"],
    ["صلاح بوخاطر", "صلاح بو خاطر"],
    ["أحمد خضر الطرابلسي", "أحمد الطرابلسي"],
  ].map(([from, to]) => [normalize(from), normalize(to)]),
);

function normalize(value) {
  return String(value)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function stripVariant(value) {
  return String(value)
    .replace(/\s*\([^)]*\)\s*$/, "")
    .split(" - ")[0]
    .trim();
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function splitRadioName(ar, en) {
  let baseAr = ar.trim();
  let variantAr = "";
  let baseEn = en.trim();
  let variantEn = "";

  const arParts = ar.split(" - ");
  if (arParts.length > 1) {
    baseAr = arParts[0].trim();
    variantAr = arParts.slice(1).join(" - ").trim();
  }

  const enParts = en.split(" - ");
  if (enParts.length > 1) {
    baseEn = enParts[0].trim();
    variantEn = enParts.slice(1).join(" - ").trim();
  } else {
    const match = en.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (match) {
      baseEn = match[1].trim();
      variantEn = match[2].trim();
    }
  }

  return { baseAr, variantAr, baseEn, variantEn };
}

const everyayahNames = JSON.parse(fs.readFileSync(EVERYAYAH_NAMES, "utf8")).reciters;
const catalog = JSON.parse(fs.readFileSync(MP3QURAN_CATALOG, "utf8"));
const radioSource = fs.readFileSync(RADIO_DATA, "utf8");

const radioStationRe =
  /nameAr:\s*"([^"]+)",\s*\n\s*nameEn:\s*"([^"]+)",\s*\n(?:\s*reciterId:\s*"[^"]+",\s*\n)?(?:\s*variantAr:\s*"[^"]*",\s*\n)?(?:\s*variantEn:\s*"[^"]*",\s*\n)?\s*url:\s*"([^"]+)",\s*\n\s*category:\s*"([^"]+)",/g;

const radioStations = [];
let radioMatch;
while ((radioMatch = radioStationRe.exec(radioSource))) {
  radioStations.push({
    nameAr: radioMatch[1],
    nameEn: radioMatch[2],
    url: radioMatch[3],
    category: radioMatch[4],
  });
}

const mp3Reciters = new Map();
const editionsByReciter = new Map();
for (const edition of catalog.editions) {
  if (!mp3Reciters.has(edition.reciterId)) {
    mp3Reciters.set(edition.reciterId, {
      id: edition.reciterId,
      nameAr: edition.nameAr,
      nameEn: edition.nameEn,
    });
  }
  if (!editionsByReciter.has(edition.reciterId)) {
    editionsByReciter.set(edition.reciterId, []);
  }
  editionsByReciter.get(edition.reciterId).push(edition);
}

/**
 * Pick the best edition for a reciter page: Hafs first, murattal first,
 * complete mushaf first, then the lowest moshaf id.
 */
const preferredListenEdition = new Map();
for (const [reciterId, editions] of editionsByReciter) {
  const rank = (edition) =>
    (edition.rewayaId === 1 ? 0 : 1000) +
    (edition.styleKey === "murattal" ? 0 : 100) +
    (edition.surahTotal >= 114 ? 0 : 10) +
    edition.moshafId / 1_000_000;
  const [best] = [...editions].sort((a, b) => rank(a) - rank(b));
  if (best) preferredListenEdition.set(reciterId, best.id);
}

const everyByBaseAr = new Map();
const everyByBaseEn = new Map();
for (const reciter of everyayahNames) {
  const keyAr = normalize(stripVariant(reciter.nameAr));
  const keyEn = normalize(stripVariant(reciter.nameEn));
  if (!everyByBaseAr.has(keyAr)) everyByBaseAr.set(keyAr, []);
  if (!everyByBaseEn.has(keyEn)) everyByBaseEn.set(keyEn, []);
  everyByBaseAr.get(keyAr).push(reciter);
  everyByBaseEn.get(keyEn).push(reciter);
}

const mp3ByBaseAr = new Map();
const mp3ByBaseEn = new Map();
for (const reciter of mp3Reciters.values()) {
  const keyAr = normalize(stripVariant(reciter.nameAr));
  const keyEn = normalize(stripVariant(reciter.nameEn));
  if (!mp3ByBaseAr.has(keyAr)) mp3ByBaseAr.set(keyAr, reciter);
  if (!mp3ByBaseEn.has(keyEn)) mp3ByBaseEn.set(keyEn, reciter);
}

function findMp3Reciter(nameAr, nameEn) {
  const keyAr = normalize(stripVariant(nameAr));
  const keyEn = normalize(stripVariant(nameEn));
  const alias = RADIO_ALIASES.get(keyAr);
  return (
    mp3ByBaseAr.get(keyAr) ??
    mp3ByBaseEn.get(keyEn) ??
    (alias ? mp3ByBaseAr.get(alias) : undefined) ??
    null
  );
}

const everyByMp3 = new Map();
for (const reciter of everyayahNames) {
  const mp3 = findMp3Reciter(reciter.nameAr, reciter.nameEn);
  if (!mp3) continue;
  if (!everyByMp3.has(mp3.id)) everyByMp3.set(mp3.id, []);
  everyByMp3.get(mp3.id).push(reciter);
}

const reciterRecords = new Map();
const usedIds = new Set();

function makeId(nameEn, fallback) {
  const base = slugify(nameEn) || fallback;
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

function addAlias(set, value) {
  const trimmed = String(value).trim();
  if (trimmed) set.add(trimmed);
}

for (const mp3 of [...mp3Reciters.values()].sort((a, b) => a.id - b.id)) {
  const everyEntries = everyByMp3.get(mp3.id) ?? [];
  const preferred = [...everyEntries].sort((a, b) => a.id.localeCompare(b.id))[0];
  const nameAr = stripVariant(preferred?.nameAr ?? mp3.nameAr);
  const nameEn = stripVariant(preferred?.nameEn ?? mp3.nameEn);
  const id = makeId(nameEn, `reciter-${mp3.id}`);
  const aliasesAr = new Set();
  const aliasesEn = new Set();

  addAlias(aliasesAr, mp3.nameAr);
  addAlias(aliasesEn, mp3.nameEn);
  for (const entry of everyEntries) {
    addAlias(aliasesAr, entry.nameAr);
    addAlias(aliasesEn, entry.nameEn);
    addAlias(aliasesAr, stripVariant(entry.nameAr));
    addAlias(aliasesEn, stripVariant(entry.nameEn));
  }
  aliasesAr.delete(nameAr);
  aliasesEn.delete(nameEn);

  reciterRecords.set(mp3.id, {
    id,
    nameAr,
    nameEn,
    aliasesAr: [...aliasesAr],
    aliasesEn: [...aliasesEn],
    sources: {
      everyAyah: everyEntries.map((entry) => entry.id).sort(),
      mp3quran: [mp3.id],
      listenEditionId: preferredListenEdition.get(mp3.id),
    },
  });
}

for (const reciter of everyayahNames) {
  if (findMp3Reciter(reciter.nameAr, reciter.nameEn)) continue;
  const nameAr = stripVariant(reciter.nameAr);
  const nameEn = stripVariant(reciter.nameEn);
  const id = makeId(nameEn, reciter.id);
  reciterRecords.set(`everyayah:${reciter.id}`, {
    id,
    nameAr,
    nameEn,
    aliasesAr: reciter.nameAr === nameAr ? [] : [reciter.nameAr],
    aliasesEn: reciter.nameEn === nameEn ? [] : [reciter.nameEn],
    sources: {
      everyAyah: [reciter.id],
      mp3quran: [],
    },
  });
}

const radioMappings = [];
const unresolvedRadio = [];
for (const station of radioStations) {
  if (station.category !== "reciters") continue;
  const { baseAr, variantAr, baseEn, variantEn } = splitRadioName(
    station.nameAr,
    station.nameEn,
  );
  const mp3 = findMp3Reciter(baseAr, baseEn);
  let record = mp3 ? reciterRecords.get(mp3.id) : null;
  if (!record) {
    const every = everyByBaseAr.get(normalize(baseAr))?.[0];
    if (every) {
      record = [...reciterRecords.values()].find((item) =>
        item.sources.everyAyah.includes(every.id),
      );
    }
  }
  if (!record) {
    unresolvedRadio.push(station);
    continue;
  }
  if (!record.aliasesAr.includes(station.nameAr) && station.nameAr !== record.nameAr) {
    record.aliasesAr.push(station.nameAr);
  }
  if (!record.aliasesEn.includes(station.nameEn) && station.nameEn !== record.nameEn) {
    record.aliasesEn.push(station.nameEn);
  }
  radioMappings.push({
    key: `${station.nameEn}::${station.url}`,
    nameAr: station.nameAr,
    nameEn: station.nameEn,
    reciterId: record.id,
    variantAr,
    variantEn,
  });
}

if (unresolvedRadio.length) {
  throw new Error(
    `Unresolved radio reciters:\n${unresolvedRadio
      .map((item) => `${item.nameAr} | ${item.nameEn}`)
      .join("\n")}`,
  );
}

const records = [...reciterRecords.values()]
  .map((record) => ({
    ...record,
    aliasesAr: [...new Set(record.aliasesAr)].sort(),
    aliasesEn: [...new Set(record.aliasesEn)].sort(),
  }))
  .sort((a, b) => a.nameEn.localeCompare(b.nameEn));

const nextRegistry = { version: 1, reciters: records };
const serialized = `${JSON.stringify(nextRegistry, null, 2)}\n`;

if (check) {
  const current = fs.existsSync(REGISTRY) ? fs.readFileSync(REGISTRY, "utf8") : "";
  const normalizeEol = (value) => value.replace(/\r\n/g, "\n");
  if (normalizeEol(current) !== normalizeEol(serialized)) {
    console.error("reciter registry is stale; run npm run audio:reciters");
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(REGISTRY, serialized);
}

if (radioReport) {
  fs.writeFileSync(radioReport, `${JSON.stringify(radioMappings, null, 2)}\n`);
}

console.log({
  canonical: records.length,
  everyAyah: everyayahNames.length,
  mp3quran: mp3Reciters.size,
  radioReciters: radioStations.filter((station) => station.category === "reciters")
    .length,
  radioMapped: radioMappings.length,
  radioUnresolved: unresolvedRadio.length,
  registry: REGISTRY,
});
