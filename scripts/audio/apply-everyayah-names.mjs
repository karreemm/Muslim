#!/usr/bin/env node
/**
 * Apply the manually reviewed EveryAyah names to the catalog.
 *
 * You can edit both nameEn and nameAr in the CSV. Keep id, folder and
 * bitrate unchanged so the row still maps to the catalog entry.
 *
 * Usage:
 *   npm run audio:everyayah:names
 *   npm run audio:everyayah:names -- --csv=data/audio/my-names.csv
 *   npm run audio:everyayah:names -- --dry-run
 */

import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "data/audio/everyayah-catalog.json");
const DEFAULT_CSV_PATH = path.join(ROOT, "data/audio/everyayah-names.csv");
const TEMPLATE_CSV_PATH = path.join(
  ROOT,
  "data/audio/everyayah-names.template.csv",
);
const OUTPUT_NAMES_PATH = path.join(
  ROOT,
  "data/audio/everyayah-names.json",
);

function parseArgs(argv) {
  const options = {
    csv: null,
    json: null,
    dryRun: false,
  };
  for (const argument of argv) {
    if (argument === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (argument === "--help" || argument === "-h") {
      console.log(
        "Usage: node scripts/audio/apply-everyayah-names.mjs [--csv=path|--json=path] [--dry-run]",
      );
      process.exit(0);
    }
    const [key, value] = argument.split("=");
    if (key === "--csv") options.csv = value;
    else if (key === "--json") options.json = value;
    else throw new Error(`Unknown argument: ${argument}`);
  }
  return options;
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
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

function parseBitrate(value) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

async function loadRows(options) {
  if (options.json) {
    const data = await readJson(options.json);
    return Array.isArray(data) ? data : data.reciters ?? [];
  }

  const csvPath = options.csv
    ? path.resolve(options.csv)
    : (await exists(DEFAULT_CSV_PATH))
      ? DEFAULT_CSV_PATH
      : TEMPLATE_CSV_PATH;

  if (!(await exists(csvPath))) {
    throw new Error(`CSV not found: ${csvPath}`);
  }
  console.log(`Reading names from ${path.relative(ROOT, csvPath)}`);
  return parseCsv(await readFile(csvPath, "utf8"));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const catalog = await readJson(CATALOG_PATH);
  const rows = await loadRows(options);

  if (!Array.isArray(catalog.reciters)) {
    throw new Error("Catalog has no reciters.");
  }

  const byId = new Map(catalog.reciters.map((reciter) => [reciter.id, reciter]));
  const changes = [];
  const errors = [];

  for (const row of rows) {
    const id = row.id?.trim();
    if (!id) continue;
    const reciter = byId.get(id);
    if (!reciter) {
      errors.push(`${id}: not in catalog`);
      continue;
    }

    const nameEn = (row.nameEn ?? "").trim() || reciter.nameEn;
    const nameAr = (row.nameAr ?? "").trim() || reciter.nameAr;
    const folder = (row.folder ?? "").trim();
    const bitrate = parseBitrate(row.bitrate);

    if (folder && folder !== reciter.source.folder) {
      errors.push(
        `${id}: folder "${folder}" does not match catalog "${reciter.source.folder}"`,
      );
      continue;
    }
    if (bitrate !== null && bitrate !== reciter.source.bitrate) {
      errors.push(
        `${id}: bitrate ${bitrate} does not match catalog ${reciter.source.bitrate}`,
      );
      continue;
    }

    const next = {
      nameEn,
      nameAr,
      nameStatus:
        row.nameStatus === "needs-review"
          ? "needs-review"
          : nameEn && nameAr
            ? "filled"
            : "needs-review",
    };
    const before = {
      nameEn: reciter.nameEn,
      nameAr: reciter.nameAr,
      nameStatus: reciter.nameStatus,
    };
    if (
      before.nameEn !== next.nameEn ||
      before.nameAr !== next.nameAr ||
      before.nameStatus !== next.nameStatus
    ) {
      changes.push({ id, before, after: next });
      if (!options.dryRun) Object.assign(reciter, next);
    }
  }

  if (errors.length > 0) {
    console.error("Validation errors:");
    for (const error of errors) console.error(`  - ${error}`);
    if (!options.dryRun) process.exitCode = 1;
  }

  const needsReview = catalog.reciters.filter(
    (reciter) => !reciter.nameAr || reciter.nameStatus === "needs-review",
  );

  console.log(`Rows read: ${rows.length}`);
  console.log(`Name changes: ${changes.length}`);
  for (const change of changes.slice(0, 30)) {
    console.log(
      `  ${change.id}: "${change.before.nameEn}" / "${change.before.nameAr}" -> "${change.after.nameEn}" / "${change.after.nameAr}"`,
    );
  }
  if (changes.length > 30) console.log(`  ... and ${changes.length - 30} more`);
  console.log(`Still needing Arabic names: ${needsReview.length}`);
  for (const reciter of needsReview.slice(0, 40)) {
    console.log(`  ${reciter.id} | ${reciter.nameEn}`);
  }

  if (options.dryRun) {
    console.log("Dry run: no files written.");
    return;
  }

  await writeJson(CATALOG_PATH, catalog);
  await writeJson(OUTPUT_NAMES_PATH, {
    generatedAt: new Date().toISOString(),
    provider: "everyAyah",
    reciters: catalog.reciters.map((reciter) => ({
      id: reciter.id,
      nameEn: reciter.nameEn,
      nameAr: reciter.nameAr,
      nameStatus: reciter.nameStatus,
      style: reciter.style,
      folder: reciter.source.folder,
      bitrate: reciter.source.bitrate,
    })),
  });

  console.log(`Updated ${path.relative(ROOT, CATALOG_PATH)}`);
  console.log(`Wrote ${path.relative(ROOT, OUTPUT_NAMES_PATH)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
