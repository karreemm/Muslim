#!/usr/bin/env node

/**
 * Keep data/searchQuran/quran-index.json page numbers aligned with the
 * actual mushaf layout used by the reader.
 *
 * The reader renders public/layout/pages/*.json and resolves verses through
 * public/layout/index.json.verseToPages. The search index's `page` field came
 * from a different page-boundary source, so a small number of ayahs pointed
 * at the wrong reader page. This script updates only those `page` values and
 * preserves the minified file formatting.
 *
 * Usage:
 *   node scripts/sync-quran-index-pages.mjs
 *   node scripts/sync-quran-index-pages.mjs --check
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_PATH = path.join(ROOT, "data/searchQuran/quran-index.json");
const LAYOUT_INDEX_PATH = path.join(ROOT, "public/layout/index.json");

const checkOnly = process.argv.includes("--check");

function fail(message) {
  throw new Error(message);
}

async function main() {
  const raw = await readFile(INDEX_PATH, "utf8");
  const entries = JSON.parse(raw);
  const layout = JSON.parse(await readFile(LAYOUT_INDEX_PATH, "utf8"));

  if (!Array.isArray(entries)) {
    fail("quran-index.json must contain an array of ayah entries");
  }

  const pageByKey = layout.verseToPages;
  if (!pageByKey || typeof pageByKey !== "object") {
    fail("public/layout/index.json is missing verseToPages");
  }

  const pageFor = (entry) => {
    const pages = pageByKey[entry.key];
    if (!Array.isArray(pages) || pages.length === 0) {
      fail(`No layout page mapping for ayah ${entry.key}`);
    }
    return pages[0];
  };

  const mismatches = [];
  for (const entry of entries) {
    const expected = pageFor(entry);
    if (entry.page !== expected) {
      mismatches.push({ key: entry.key, current: entry.page, expected });
    }
  }

  if (checkOnly) {
    if (mismatches.length > 0) {
      console.error(
        `Quran index page drift: ${mismatches.length} ayah page value(s) differ from the reader layout.`,
      );
      for (const item of mismatches.slice(0, 20)) {
        console.error(
          `- ${item.key}: quran-index page ${item.current}, layout page ${item.expected}`,
        );
      }
      if (mismatches.length > 20) {
        console.error(`... and ${mismatches.length - 20} more`);
      }
      console.error(
        "\nRun `npm run sync:quran-index-pages` to align the search index.",
      );
      process.exit(1);
    }
    console.log("Quran index pages: OK (all 6,236 ayahs match the reader layout)");
    return;
  }

  if (mismatches.length === 0) {
    console.log("Quran index pages already aligned with the reader layout");
    return;
  }

  // Replace only the `page` property inside each affected object so the
  // committed minified JSON does not become a whole-file diff.
  const keyMatches = [...raw.matchAll(/"key":"(\d+:\d+)"/g)];
  const expectedByKey = new Map(
    mismatches.map((item) => [item.key, item.expected]),
  );

  let output = "";
  let lastIndex = 0;

  for (let index = 0; index < keyMatches.length; index += 1) {
    const match = keyMatches[index];
    const key = match[1];
    const start = match.index ?? 0;
    const end =
      index + 1 < keyMatches.length
        ? (keyMatches[index + 1].index ?? raw.length)
        : raw.length;

    output += raw.slice(lastIndex, start);
    let segment = raw.slice(start, end);

    const expected = expectedByKey.get(key);
    if (expected !== undefined) {
      let replaced = false;
      segment = segment.replace(/"page":(\d+)/, (_full, _current) => {
        replaced = true;
        return `"page":${expected}`;
      });
      if (!replaced) {
        fail(`Could not locate page field for ayah ${key}`);
      }
    }

    output += segment;
    lastIndex = end;
  }

  output += raw.slice(lastIndex);

  const reparsed = JSON.parse(output);
  for (let index = 0; index < reparsed.length; index += 1) {
    const entry = reparsed[index];
    const expected = pageFor(entry);
    if (entry.page !== expected) {
      fail(`Failed to update page for ayah ${entry.key}`);
    }
  }

  await writeFile(INDEX_PATH, output, "utf8");
  console.log(
    `Updated ${mismatches.length} ayah page value(s) in data/searchQuran/quran-index.json`,
  );
  console.log(
    mismatches
      .map((item) => `${item.key}: ${item.current} -> ${item.expected}`)
      .join("\n"),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
