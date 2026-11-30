#!/usr/bin/env node
/**
 * Stage 1: complete EveryAyah catalogue health analysis.
 *
 * Checks every ayah file for every reciter folder, groups folders into
 * unique reciters, picks the preferred complete bitrate, and writes:
 *
 *   reports/audio/everyayah/health.json
 *   reports/audio/everyayah/health.md
 *   reports/audio/everyayah/folders/<folder>.json
 *   data/audio/everyayah-names.template.json
 *   data/audio/everyayah-names.template.csv
 *   data/audio/everyayah-catalog.json          (full runs only)
 *
 * This stage does not generate timing data. Stage 2 does.
 *
 * Usage:
 *   node scripts/audio/everyayah-health.mjs
 *   node scripts/audio/everyayah-health.mjs --concurrency=128
 *   node scripts/audio/everyayah-health.mjs --sample --concurrency=32
 *   node scripts/audio/everyayah-health.mjs --only=Alafasy_64kbps
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const RECITATIONS_URL = "https://www.everyayah.com/data/recitations.js";
const AUDIO_BASE = "https://www.everyayah.com/data";
const DEFAULT_CONCURRENCY = 128;
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_RETRIES = 3;
const FOLDER_ABORT_AFTER = 100;
const PROGRESS_EVERY_FILES = 500;

const OUTPUT_DIR = "reports/audio/everyayah";
const FOLDER_DIR = path.join(OUTPUT_DIR, "folders");
const PROGRESS_PATH = path.join(OUTPUT_DIR, "health-progress.json");
const CATALOG_PATH = "data/audio/everyayah-catalog.json";
const NAMES_JSON_PATH = "data/audio/everyayah-names.template.json";
const NAMES_CSV_PATH = "data/audio/everyayah-names.template.csv";

const AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128,
  111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73,
  54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60,
  49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52,
  44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19,
  26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3,
  6, 3, 5, 4, 5, 6,
];

const SAMPLE_FILES = ["001001", "002255", "018001", "036001", "055001", "114006"];
const BITRATE_PRIORITY = [64, 128, 32, 192, 16];

/** Existing app IDs keep their storage keys and share links. */
const KNOWN_RECITER_FOLDERS = [
  ["Abdullah_Basfar_", "ar.abdullahbasfar"],
  ["Abdurrahmaan_As-Sudais_", "ar.abdurrahmaansudais"],
  ["Abu_Bakr_Ash-Shaatree_", "ar.shaatree"],
  ["Ahmed_ibn_Ali_al-Ajamy_", "ar.ahmedajamy"],
  ["Alafasy_", "ar.alafasy"],
  ["Hani_Rifai_", "ar.hanirifai"],
  ["Husary_Mujawwad_", "ar.husarymujawwad"],
  ["Husary_128kbps_Mujawwad", "ar.husarymujawwad"],
  ["Hudhaify_", "ar.hudhaify"],
  ["Ibrahim_Akhdar_", "ar.ibrahimakhbar"],
  ["Maher_AlMuaiqly_", "ar.mahermuaiqly"],
  ["MaherAlMuaiqly128kbps", "ar.mahermuaiqly"],
  ["Muhammad_Ayyoub_", "ar.muhammadayyoub"],
  ["Muhammad_Jibreel_", "ar.muhammadjibreel"],
  ["Saood_ash-Shuraym_", "ar.saoodshuraym"],
  ["Minshawy_Murattal_", "ar.minshawi"],
];

const KNOWN_ARABIC_NAMES = {
  "ar.abdullahbasfar": "عبد الله بصفر",
  "ar.abdurrahmaansudais": "عبدالرحمن السديس",
  "ar.shaatree": "أبو بكر الشاطري",
  "ar.ahmedajamy": "أحمد العجمي",
  "ar.alafasy": "مشاري العفاسي",
  "ar.hanirifai": "هاني الرفاعي",
  "ar.husarymujawwad": "محمود الحصري (المجود)",
  "ar.hudhaify": "علي الحذيفي",
  "ar.ibrahimakhbar": "إبراهيم الأخضر",
  "ar.mahermuaiqly": "ماهر المعيقلي",
  "ar.muhammadayyoub": "محمد أيوب",
  "ar.muhammadjibreel": "محمد جبريل",
  "ar.saoodshuraym": "سعود الشريم",
  "ar.minshawi": "محمد المنشاوي",
};

const CANONICAL_NAMES = {
  "ar.abdullahbasfar": "Abdullah Basfar",
  "ar.abdurrahmaansudais": "Abdurrahman Al-Sudais",
  "ar.shaatree": "Abu Bakr Ash-Shaatree",
  "ar.ahmedajamy": "Ahmed Al-Ajamy",
  "ar.alafasy": "Mishary Alafasy",
  "ar.hanirifai": "Hani Rifai",
  "ar.husarymujawwad": "Mahmoud Al-Husary (Mujawwad)",
  "ar.hudhaify": "Ali Al-Hudhaify",
  "ar.ibrahimakhbar": "Ibrahim Akhdar",
  "ar.mahermuaiqly": "Maher Al Muaiqly",
  "ar.muhammadayyoub": "Muhammad Ayyoub",
  "ar.muhammadjibreel": "Muhammad Jibreel",
  "ar.saoodshuraym": "Saood Ash-Shuraym",
  "ar.minshawi": "Mohamed El-Minshawi",
};

const CANONICAL_ALIASES = [
  { pattern: /ahmed.*ajamy/i, id: "ar.ahmedajamy" },
  { pattern: /^menshawi$/i, id: "ar.minshawi" },
];

const INTENTIONALLY_EXCLUDED_FOLDERS = new Map([
  [
    "AbdulSamad_64kbps_QuranExplorer.Com",
    "Different/corrupt recording; duplicate of Abdul_Basit_Murattal_64kbps",
  ],
]);

const NAME_OVERRIDE_PATHS = [
  "data/audio/everyayah-names.csv",
  "data/audio/everyayah-names.template.csv",
];

const REVIEW_NOTES = [
  {
    match: /menshawi/i,
    note: "Possible duplicate of ar.minshawi (Minshawy Murattal). Review before publishing.",
  },
  {
    match: /hussary|husary/i,
    note: "Husary and Husary Mujawwad are different recordings; keep both.",
  },
];

function parseArgs(argv) {
  const options = {
    concurrency: DEFAULT_CONCURRENCY,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    retries: DEFAULT_RETRIES,
    sample: false,
    only: null,
    limit: null,
    resume: true,
  };

  for (const argument of argv) {
    if (argument === "--no-resume") {
      options.resume = false;
      continue;
    }
    if (argument === "--sample") {
      options.sample = true;
      continue;
    }
    if (argument === "--help" || argument === "-h") {
      printHelp();
      process.exit(0);
    }

    const [key, rawValue] = argument.split("=");
    const value = rawValue ?? "";
    if (key === "--concurrency") {
      options.concurrency = clampInt(value, 1, 512, DEFAULT_CONCURRENCY);
    } else if (key === "--timeout") {
      options.timeoutMs = clampInt(value, 1_000, 60_000, DEFAULT_TIMEOUT_MS);
    } else if (key === "--retries") {
      options.retries = clampInt(value, 0, 10, DEFAULT_RETRIES);
    } else if (key === "--only") {
      options.only = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    } else if (key === "--limit") {
      options.limit = clampInt(value, 1, 10_000, 0) || null;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

function printHelp() {
  console.log(`EveryAyah health analysis (Stage 1)

Options:
  --concurrency=128   concurrent requests (1-512)
  --timeout=15000     request timeout in ms
  --retries=3         retries for transient failures
  --sample            check 6 representative ayahs per folder
  --only=Folder1,...  restrict to specific EveryAyah folders
  --limit=10          restrict to the first N folders
  --no-resume         ignore reports/audio/everyayah/health-progress.json

Outputs:
  ${OUTPUT_DIR}/health.json
  ${OUTPUT_DIR}/health.md
  ${OUTPUT_DIR}/folders/*.json
  ${NAMES_JSON_PATH}
  ${NAMES_CSV_PATH}
  ${CATALOG_PATH} (full runs only)
`);
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pad3(value) {
  return String(value).padStart(3, "0");
}

function buildAllFiles() {
  const files = [];
  for (let surah = 1; surah <= 114; surah += 1) {
    const count = AYAH_COUNTS[surah - 1];
    for (let ayah = 1; ayah <= count; ayah += 1) {
      files.push(`${pad3(surah)}${pad3(ayah)}`);
    }
  }
  return files;
}

function folderFileName(folder) {
  return folder.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function parseBitrate(value) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Folder names such as "Parhizgar_48kbps" are more reliable than the provider
// metadata, which occasionally disagrees (Parhizgar is listed as 64 there).
function bitrateFromFolder(folder) {
  const match = String(folder ?? "").match(/(\d{2,3})kbps/i);
  return match ? Number.parseInt(match[1], 10) : null;
}

function isTranslationEntry(entry) {
  const folder = String(entry.subfolder ?? "");
  return (
    folder.startsWith("translations/") ||
    folder.startsWith("MultiLanguage/") ||
    folder.startsWith("English/") ||
    /translation/i.test(folder)
  );
}

function bitrateRank(bitrate) {
  const index = BITRATE_PRIORITY.indexOf(bitrate);
  return index === -1 ? BITRATE_PRIORITY.length : index;
}

function slugify(value) {
  return String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function knownIdForFolders(entries) {
  for (const entry of entries) {
    const folder = entry.subfolder;
    for (const [prefix, id] of KNOWN_RECITER_FOLDERS) {
      if (folder === prefix || folder.startsWith(prefix)) return id;
    }
  }
  return null;
}

function deriveStyle(name) {
  if (/mujawwad/i.test(name)) return "Mujawwad";
  if (/muallim|mo'?lim/i.test(name)) return "Mu'allim";
  if (/mualim/i.test(name)) return "Mu'allim";
  return "Murattal";
}

function cleanDisplayName(name) {
  return String(name)
    .replace(/[_-]?\d+\s*kbps/gi, "")
    .replace(/\.(com|net)\b/gi, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJson(url, timeoutMs) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status} ${response.statusText}`);
  }
  return response.json();
}

async function readJsonIfPresent(filePath) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function writeText(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, data, "utf8");
}

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < clean.length; index += 1) {
    const character = clean[index];
    if (inQuotes) {
      if (character === '"') {
        if (clean[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (character !== "\r") {
      field += character;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((cells) =>
    cells.some((cell) => cell.trim() !== ""),
  );
  if (nonEmpty.length === 0) return [];

  const headers = nonEmpty[0].map((header) => header.trim());
  return nonEmpty.slice(1).map((cells) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = (cells[index] ?? "").trim();
    });
    return record;
  });
}

async function loadNameOverrides() {
  for (const relativePath of NAME_OVERRIDE_PATHS) {
    try {
      const text = await readFile(path.join(ROOT, relativePath), "utf8");
      const rows = parseCsv(text);
      const overrides = new Map();
      for (const row of rows) {
        if (!row.id) continue;
        overrides.set(row.id, {
          nameEn: row.nameEn ?? "",
          nameAr: row.nameAr ?? "",
          nameStatus:
            row.nameStatus === "needs-review" ? "needs-review" : undefined,
        });
      }
      if (overrides.size > 0) {
        console.log(
          `Preserving names from ${relativePath} (${overrides.size} rows).`,
        );
        return overrides;
      }
    } catch {
      // Try the next path.
    }
  }
  return new Map();
}

async function checkFile(folder, file, options) {
  const url = `${AUDIO_BASE}/${folder}/${file}.mp3`;
  let last = null;

  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Range: "bytes=0-1023" },
        signal: AbortSignal.timeout(options.timeoutMs),
      });

      if (response.status === 200 || response.status === 206) {
        await response.body?.cancel().catch(() => {});
        return { ok: true, status: response.status };
      }

      if ([403, 404, 410].includes(response.status)) {
        await response.body?.cancel().catch(() => {});
        return { ok: false, missing: true, status: response.status };
      }

      last = { status: response.status };
      await response.body?.cancel().catch(() => {});
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number.parseFloat(
          response.headers.get("retry-after") ?? "0",
        );
        await sleep(
          Math.max(400, Number.isFinite(retryAfter) ? retryAfter * 1000 : 0) +
            Math.random() * 250,
        );
      }
    } catch (error) {
      last = {
        error:
          error?.name === "TimeoutError"
            ? "timeout"
            : error instanceof Error
              ? error.message
              : String(error),
      };
    }

    if (attempt < options.retries) {
      await sleep(250 * (attempt + 1) + Math.random() * 250);
    }
  }

  return { ok: false, missing: false, ...(last ?? { error: "unknown" }) };
}

async function checkFolder(folder, options, onProgress) {
  const files = options.sample ? SAMPLE_FILES : buildAllFiles();
  const missing = [];
  const errors = [];
  let success = 0;
  let checked = 0;
  let cursor = 0;
  let definiteFailures = 0;
  let aborted = false;
  const startedAt = Date.now();

  const workerCount = Math.min(options.concurrency, files.length);

  async function worker() {
    while (true) {
      if (aborted) return;
      const index = cursor;
      cursor += 1;
      if (index >= files.length) return;

      const file = files[index];
      const result = await checkFile(folder, file, options);

      checked += 1;
      if (result.ok) {
        success += 1;
        definiteFailures = 0;
      } else if (result.missing) {
        missing.push(file);
        definiteFailures += 1;
        if (success === 0 && definiteFailures >= FOLDER_ABORT_AFTER) {
          aborted = true;
          return;
        }
      } else {
        errors.push({
          file,
          status: result.status ?? null,
          error: result.error ?? "unknown",
        });
      }

      if (checked % PROGRESS_EVERY_FILES === 0) {
        const summary = {
          folder,
          checked,
          total: files.length,
          success,
          missing: missing.length,
          errors: errors.length,
        };
        onProgress?.(summary);
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, worker));

  const status = aborted
    ? "missing"
    : missing.length === 0 && errors.length === 0
      ? "complete"
      : missing.length > 0
        ? "incomplete"
        : "unknown";

  return {
    folder,
    total: files.length,
    checked,
    success,
    missing,
    errors,
    status,
    aborted,
    elapsedMs: Date.now() - startedAt,
  };
}

async function runHealth(folders, options) {
  await mkdir(FOLDER_DIR, { recursive: true });

  const mode = options.sample ? "sample" : "full";
  let progress = options.resume
    ? (await readJsonIfPresent(PROGRESS_PATH)) ?? { mode, folders: {} }
    : { mode, folders: {} };
  if (!progress.folders || progress.mode !== mode) {
    // Sample results must never be reused as full results.
    progress = { mode, folders: {} };
  }
  progress.mode = mode;

  const results = new Map();
  let index = 0;

  for (const entry of folders) {
    index += 1;
    const folder = entry.subfolder;
    const resultPath = path.join(FOLDER_DIR, `${folderFileName(folder)}.json`);
    const previous = progress.folders[folder];

    if (previous?.done) {
      const saved = await readJsonIfPresent(resultPath);
      if (saved) {
        results.set(folder, saved);
        console.log(
          `[${index}/${folders.length}] ${folder}: cached (${saved.status})`,
        );
        continue;
      }
    }

    console.log(
      `[${index}/${folders.length}] ${folder}: checking ${options.sample ? SAMPLE_FILES.length : "all"} files at ${options.concurrency} concurrency...`,
    );

    const result = await checkFolder(folder, options, (summary) => {
      const percent = Math.round((summary.checked / summary.total) * 100);
      console.log(
        `  ${folder}: ${percent}% (${summary.success} ok, ${summary.missing} missing, ${summary.errors} errors)`,
      );
    });

    await writeJson(resultPath, result);
    results.set(folder, result);
    progress.folders[folder] = {
      done: true,
      status: result.status,
      file: routeRelative(resultPath),
    };
    await writeJson(PROGRESS_PATH, {
      updatedAt: new Date().toISOString(),
      mode: options.sample ? "sample" : "full",
      folders: progress.folders,
    });

    console.log(
      `  ${folder}: ${result.status} — ${result.success}/${result.total} ok, ${result.missing.length} missing, ${result.errors.length} errors in ${Math.round(result.elapsedMs / 1000)}s`,
    );
  }

  return results;
}

function routeRelative(filePath) {
  return path.relative(ROOT, filePath).replaceAll("\\", "/");
}

function groupReciters(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const canonical = canonicalForEntry(entry);
    if (!groups.has(canonical.key)) {
      groups.set(canonical.key, {
        id: canonical.id,
        name: canonical.name,
        entries: [],
      });
    }
    groups.get(canonical.key).entries.push(entry);
  }
  return [...groups.values()];
}

function canonicalForEntry(entry) {
  const known = knownIdForFolders([entry]);
  if (known) {
    return {
      key: known,
      id: known,
      name: CANONICAL_NAMES[known] ?? cleanDisplayName(entry.name),
    };
  }

  for (const alias of CANONICAL_ALIASES) {
    if (alias.pattern.test(entry.name) || alias.pattern.test(entry.subfolder)) {
      return {
        key: alias.id,
        id: alias.id,
        name: CANONICAL_NAMES[alias.id] ?? cleanDisplayName(entry.name),
      };
    }
  }

  const name = cleanDisplayName(entry.name);
  return { key: `name:${name.toLowerCase()}`, id: null, name };
}

function chooseEntry(group, healthByFolder) {
  const sorted = [...group.entries].sort(
    (a, b) =>
      bitrateRank(bitrateFromFolder(a.subfolder) ?? a.bitrate) -
      bitrateRank(bitrateFromFolder(b.subfolder) ?? b.bitrate),
  );

  for (const entry of sorted) {
    if (healthByFolder.get(entry.subfolder)?.status === "complete") {
      return {
        ...entry,
        bitrate: bitrateFromFolder(entry.subfolder) ?? entry.bitrate,
      };
    }
  }
  return null;
}

function buildCatalog(groups, healthByFolder, nameOverrides) {
  const usedIds = new Set();
  const included = [];
  const excluded = [];
  const notes = [];

  for (const group of groups) {
    const knownId = group.id ?? knownIdForFolders(group.entries);
    const slug =
      slugify(group.name) || slugify(group.entries[0].subfolder) || "reciter";
    const proposedId = knownId ?? `everyayah.${slug}`;

    let id = proposedId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${proposedId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    const chosen = chooseEntry(group, healthByFolder);
    const override = nameOverrides.get(id);
    const nameEn = override?.nameEn || group.name;
    const nameAr = override?.nameAr || KNOWN_ARABIC_NAMES[id] || "";
    const nameStatus =
      override?.nameStatus === "needs-review"
        ? "needs-review"
        : nameEn && nameAr
          ? "filled"
          : "needs-review";
    const base = {
      id,
      nameEn,
      nameAr,
      nameStatus,
      style: deriveStyle(group.name),
      folders: group.entries
        .map((entry) => {
          const health = healthByFolder.get(entry.subfolder);
          return {
            folder: entry.subfolder,
            bitrate: bitrateFromFolder(entry.subfolder) ?? entry.bitrate,
            status: health?.status ?? "pending",
            missing: health?.missing.length ?? null,
            errors: health?.errors.length ?? null,
          };
        })
        .sort((a, b) => bitrateRank(a.bitrate) - bitrateRank(b.bitrate)),
    };

    for (const note of REVIEW_NOTES) {
      if (note.match.test(group.name)) {
        notes.push({ id, name: group.name, note: note.note });
      }
    }

    if (!chosen) {
      excluded.push({
        ...base,
        reason: "no complete EveryAyah folder",
      });
      continue;
    }

    included.push({
      ...base,
      source: {
        provider: "everyAyah",
        folder: chosen.subfolder,
        bitrate: chosen.bitrate,
      },
      alternatives: base.folders.filter(
        (folder) => folder.folder !== chosen.subfolder && folder.status === "complete",
      ),
      complete: true,
      durations: "pending",
    });
  }

  included.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  excluded.sort((a, b) => a.nameEn.localeCompare(b.nameEn));
  return { included, excluded, notes };
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function buildNamesTemplate(catalog) {
  return {
    instructions:
      "Fill nameAr for every reciter with nameStatus = needs-review. Keep id, folder and bitrate unchanged. Rows with a filled nameAr are ready for the Read catalog.",
    generatedAt: new Date().toISOString(),
    provider: "everyAyah",
    reciters: catalog.included.map((reciter) => ({
      id: reciter.id,
      nameEn: reciter.nameEn,
      nameAr: reciter.nameAr,
      nameStatus: reciter.nameStatus,
      style: reciter.style,
      folder: reciter.source.folder,
      bitrate: reciter.source.bitrate,
    })),
  };
}

function buildNamesCsv(template) {
  const lines = [
    "id,nameEn,nameAr,style,folder,bitrate,nameStatus",
    ...template.reciters.map((reciter) =>
      [
        reciter.id,
        reciter.nameEn,
        reciter.nameAr,
        reciter.style,
        reciter.folder,
        reciter.bitrate,
        reciter.nameStatus,
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];
  return `\ufeff${lines.join("\n")}\n`;
}

function buildHealthMarkdown({
  generatedAt,
  options,
  folders,
  catalog,
  intentionallyExcluded = [],
}) {
  const lines = [];
  lines.push("# EveryAyah health analysis");
  lines.push("");
  lines.push(`Generated: ${generatedAt}`);
  lines.push(`Mode: ${options.sample ? "sample" : "full"}`);
  lines.push(`Concurrency: ${options.concurrency}`);
  lines.push("");
  lines.push(`- Folders checked: ${folders.length}`);
  lines.push(`- Complete reciters: ${catalog.included.length}`);
  lines.push(`- Excluded reciters: ${catalog.excluded.length}`);
  lines.push("");
  lines.push("## Complete reciters");
  lines.push("");
  lines.push("| ID | Name | Folder | Bitrate |");
  lines.push("|---|---|---|---|");
  for (const reciter of catalog.included) {
    lines.push(
      `| ${reciter.id} | ${reciter.nameEn} | ${reciter.source.folder} | ${reciter.source.bitrate} |`,
    );
  }
  lines.push("");
  lines.push("## Excluded reciters");
  lines.push("");
  if (catalog.excluded.length === 0) {
    lines.push("None.");
  } else {
    lines.push("| ID | Name | Reason |");
    lines.push("|---|---|---|");
    for (const reciter of catalog.excluded) {
      lines.push(`| ${reciter.id} | ${reciter.nameEn} | ${reciter.reason} |`);
    }
  }
  lines.push("");
  lines.push("## Intentionally excluded folders");
  lines.push("");
  if (intentionallyExcluded.length === 0) {
    lines.push("None.");
  } else {
    lines.push("| Folder | Reason |");
    lines.push("|---|---|");
    for (const entry of intentionallyExcluded) {
      lines.push(
        `| ${entry.subfolder} | ${INTENTIONALLY_EXCLUDED_FOLDERS.get(entry.subfolder)} |`,
      );
    }
  }
  lines.push("");
  lines.push("## Incomplete folders");
  lines.push("");
  const incomplete = folders.filter(
    (folder) => folder && folder.status !== "complete",
  );
  if (incomplete.length === 0) {
    lines.push("None.");
  } else {
    lines.push("| Folder | Status | Missing | Errors |");
    lines.push("|---|---|---|---|");
    for (const folder of incomplete) {
      lines.push(
        `| ${folder.folder} | ${folder.status} | ${folder.missing.length} | ${folder.errors.length} |`,
      );
    }
  }
  lines.push("");
  lines.push("## Notes");
  lines.push("");
  if (catalog.notes.length === 0) {
    lines.push("None.");
  } else {
    for (const note of catalog.notes) {
      lines.push(`- ${note.id} (${note.name}): ${note.note}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const startedAt = Date.now();
  const generatedAt = new Date().toISOString();

  const allEntries = Object.entries(
    await fetchJson(RECITATIONS_URL, options.timeoutMs),
  )
    .filter(([key]) => key !== "ayahCount")
    .map(([key, value]) => ({
      key: Number(key),
      ...value,
      subfolder: String(value.subfolder),
      name: String(value.name ?? value.subfolder),
      bitrate: parseBitrate(value.bitrate),
    }));

  const translations = allEntries.filter(isTranslationEntry);
  const intentionallyExcluded = allEntries.filter((entry) =>
    INTENTIONALLY_EXCLUDED_FOLDERS.has(entry.subfolder),
  );
  let quranEntries = allEntries.filter(
    (entry) =>
      !isTranslationEntry(entry) &&
      !INTENTIONALLY_EXCLUDED_FOLDERS.has(entry.subfolder),
  );

  if (options.only) {
    const wanted = new Set(options.only);
    quranEntries = quranEntries.filter((entry) => wanted.has(entry.subfolder));
  }
  if (options.limit) {
    quranEntries = quranEntries.slice(0, options.limit);
  }

  if (quranEntries.length === 0) {
    throw new Error("No EveryAyah folders selected.");
  }

  console.log(
    `EveryAyah: ${allEntries.length} folders, ${translations.length} translation folders excluded, ${intentionallyExcluded.length} intentionally excluded, ${quranEntries.length} selected.`,
  );
  console.log(
    `Checking ${options.sample ? `${SAMPLE_FILES.length} sample ayahs` : "every ayah"} at ${options.concurrency} concurrent requests.`,
  );

  const folders = await runHealth(quranEntries, options);
  const folderResults = quranEntries
    .map((entry) => folders.get(entry.subfolder))
    .filter(Boolean);

  const healthByFolder = new Map(
    [...folders.entries()].map(([folder, result]) => [folder, result]),
  );
  const groups = groupReciters(quranEntries);
  const nameOverrides = await loadNameOverrides();
  const catalog = buildCatalog(groups, healthByFolder, nameOverrides);

  const completeAnalysis =
    !options.sample && !options.only && !options.limit && folderResults.every(Boolean);

  const health = {
    generatedAt,
    provider: "everyAyah",
    mode: options.sample ? "sample" : "full",
    completeAnalysis,
    concurrency: options.concurrency,
    durationMs: Date.now() - startedAt,
    counts: {
      folders: quranEntries.length,
      translationFolders: translations.length,
      intentionallyExcludedFolders: intentionallyExcluded.length,
      uniqueReciters: groups.length,
      completeReciters: catalog.included.length,
      excludedReciters: catalog.excluded.length,
    },
    folders: folderResults,
    translationFolders: translations.map((entry) => ({
      folder: entry.subfolder,
      name: entry.name,
    })),
    intentionallyExcludedFolders: intentionallyExcluded.map((entry) => ({
      folder: entry.subfolder,
      name: entry.name,
      reason: INTENTIONALLY_EXCLUDED_FOLDERS.get(entry.subfolder),
    })),
    reciters: catalog.included,
    excluded: catalog.excluded,
    notes: catalog.notes,
  };

  const suffix = completeAnalysis ? "" : ".draft";
  await writeJson(path.join(OUTPUT_DIR, `health${suffix}.json`), health);
  await writeText(
    path.join(OUTPUT_DIR, `health${suffix}.md`),
    buildHealthMarkdown({
      generatedAt,
      options,
      folders: folderResults,
      catalog,
      intentionallyExcluded,
    }),
  );

  const namesTemplate = buildNamesTemplate(catalog);
  await writeJson(
    NAMES_JSON_PATH.replace(".json", `${suffix}.json`),
    namesTemplate,
  );
  await writeText(
    NAMES_CSV_PATH.replace(".csv", `${suffix}.csv`),
    buildNamesCsv(namesTemplate),
  );

  if (completeAnalysis) {
    await writeJson(CATALOG_PATH, {
      generatedAt,
      provider: "everyAyah",
      bitratePriority: BITRATE_PRIORITY,
      reciters: catalog.included,
      excluded: catalog.excluded,
      notes: catalog.notes,
    });
  }

  console.log("");
  console.log("Done.");
  console.log(`  Complete reciters: ${catalog.included.length}`);
  console.log(`  Excluded reciters: ${catalog.excluded.length}`);
  console.log(
    `  Report: ${path.join(OUTPUT_DIR, `health${suffix}.md`)}`,
  );
  console.log(
    `  Names template: ${completeAnalysis ? NAMES_JSON_PATH : NAMES_JSON_PATH.replace(".json", ".draft.json")}`,
  );
  if (!completeAnalysis) {
    console.log("  Partial run: no final catalog was written.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
