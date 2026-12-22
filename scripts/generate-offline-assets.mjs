#!/usr/bin/env node

/**
 * Generate public/offline-assets.json from the built Next.js static assets so
 * the service worker can precache every client chunk/CSS file after deploy.
 */

import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STATIC_DIR = path.join(ROOT, ".next", "static");
const OUTPUT = path.join(ROOT, "public", "offline-assets.json");

async function walk(directory, base = "") {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const relative = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full, relative)));
    } else if (entry.isFile()) {
      files.push(`/_next/static/${relative}`);
    }
  }
  return files;
}

async function main() {
  const assets = await walk(STATIC_DIR);
  await writeFile(OUTPUT, JSON.stringify(assets), "utf8");
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)} (${assets.length} assets)`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
