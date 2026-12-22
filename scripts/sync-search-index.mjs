#!/usr/bin/env node

/**
 * Keep the client-served Quran search index in sync with the source JSON used
 * by the server search route.
 *
 * Usage:
 *   node scripts/sync-search-index.mjs
 *   node scripts/sync-search-index.mjs --check
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "data/searchQuran/quran-index.json");
const TARGET = path.join(ROOT, "public/data/search-quran/quran-index.json");
const checkOnly = process.argv.includes("--check");

async function main() {
  const source = await readFile(SOURCE, "utf8");
  if (checkOnly) {
    const target = await readFile(TARGET, "utf8").catch(() => null);
    if (target !== source) {
      throw new Error(
        "public/data/search-quran/quran-index.json is out of date. Run `npm run sync:search-index`.",
      );
    }
    console.log("Quran search index: OK (client copy matches source)");
    return;
  }
  await mkdir(path.dirname(TARGET), { recursive: true });
  await writeFile(TARGET, source, "utf8");
  console.log("Synced public/data/search-quran/quran-index.json");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
