#!/usr/bin/env node

/**
 * Generate offline manifests from the built Next.js output:
 * - public/offline-assets.json: static chunks used by optional recitation caching
 * - public/offline-core-pages.json: normalized HTML hashes for cached routes so
 *   unchanged pages are not re-downloaded after a deployment.
 */

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NEXT_DIR = path.join(ROOT, ".next");
const STATIC_DIR = path.join(NEXT_DIR, "static");
const SERVER_APP_DIR = path.join(NEXT_DIR, "server", "app");
const ASSETS_OUTPUT = path.join(ROOT, "public", "offline-assets.json");
const PAGES_OUTPUT = path.join(ROOT, "public", "offline-core-pages.json");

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
      files.push(full);
    }
  }
  return files;
}

function routeFromHtmlPath(relative) {
  const normalized = relative.replace(/\\/g, "/").replace(/\.html$/, "");
  if (!/^(ar|en)(\/|$)/.test(normalized)) return null;
  const segments = normalized.split("/");
  if (segments.at(-1) === "index") segments.pop();
  return `/${segments.join("/")}`;
}

async function generatePageHashes() {
  let buildId = "";
  try {
    buildId = (await readFile(path.join(NEXT_DIR, "BUILD_ID"), "utf8")).trim();
  } catch {
    // A missing build id still produces useful content hashes.
  }

  const htmlFiles = (await walk(SERVER_APP_DIR)).filter((file) =>
    file.endsWith(".html"),
  );
  const hashes = {};
  for (const file of htmlFiles) {
    const relative = path.relative(SERVER_APP_DIR, file);
    const route = routeFromHtmlPath(relative);
    if (!route) continue;
    let html = await readFile(file, "utf8");
    if (buildId) {
      html = html.split(buildId).join("");
    }
    hashes[route] = createHash("sha256")
      .update(html)
      .digest("hex")
      .slice(0, 16);
  }

  const sorted = Object.fromEntries(
    Object.entries(hashes).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(PAGES_OUTPUT, JSON.stringify(sorted), "utf8");
  return Object.keys(sorted).length;
}

async function main() {
  const assets = (await walk(STATIC_DIR))
    .map((file) => {
      const relative = path.relative(STATIC_DIR, file).replace(/\\/g, "/");
      return `/_next/static/${relative}`;
    })
    .sort();
  await writeFile(ASSETS_OUTPUT, JSON.stringify(assets), "utf8");
  console.log(
    `Wrote ${path.relative(ROOT, ASSETS_OUTPUT)} (${assets.length} assets)`,
  );

  const pageCount = await generatePageHashes();
  console.log(
    `Wrote ${path.relative(ROOT, PAGES_OUTPUT)} (${pageCount} routes)`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
