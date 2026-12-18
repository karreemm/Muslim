#!/usr/bin/env node

/**
 * License and attribution guard.
 *
 * Fails when a production dependency uses an unreviewed license or when the
 * required third-party notices disappear from THIRD_PARTY_LICENSES.md.
 * Run with `npm run check:licenses`; it is part of `npm run check`.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
const noticePath = path.join(root, "THIRD_PARTY_LICENSES.md");
const notices = fs.existsSync(noticePath) ? fs.readFileSync(noticePath, "utf8") : "";

const PERMISSIVE = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "CC-BY-4.0",
  "CC0-1.0",
  "MPL-2.0",
  "BlueOak-1.0.0",
  "Python-2.0",
  "Unlicense",
  "Zlib",
]);

const REQUIRED_NOTICES = [
  "Tabler Icons",
  "Kufam",
  "Amiri Quran",
  "Quran Foundation",
  "KFGQPC",
  "QUL",
  "Tarteel",
  "EveryAyah",
  "mp3Quran",
  "AlQuran Cloud",
  "Aladhan",
  "Hadith API",
  "Quran Tafseer",
  "Tilawa",
  "CC BY 4.0",
  "Tanzil",
  "ONNX Runtime",
  "Flaticon",
  "Kaaba",
];

function packageLicense(packagePath, lockEntry) {
  if (typeof lockEntry.license === "string") return lockEntry.license;
  const manifestPath = path.join(root, packagePath, "package.json");
  if (!fs.existsSync(manifestPath)) return "";
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (typeof manifest.license === "string") return manifest.license;
    if (manifest.license?.type) return manifest.license.type;
    if (Array.isArray(manifest.licenses)) {
      return manifest.licenses.map((item) => item.type).filter(Boolean).join(" OR ");
    }
  } catch {
    // Ignore malformed nested package manifests.
  }
  return "";
}

function licenseTokens(expression) {
  return expression
    .replace(/[()]/g, " ")
    .split(/\s+(?:AND|OR)\s+/i)
    .map((token) => token.trim())
    .filter(Boolean);
}

function isAllowed(expression, packagePath) {
  const tokens = licenseTokens(expression);
  if (tokens.length === 0) return false;
  const isSharpRuntime =
    packagePath.includes("node_modules/@img/sharp") || packagePath.includes("node_modules/sharp");
  return tokens.every((token) => {
    if (token === "LGPL-3.0-or-later") return isSharpRuntime;
    return PERMISSIVE.has(token);
  });
}

const violations = [];
const licenseCounts = {};

for (const [packagePath, entry] of Object.entries(lock.packages || {})) {
  if (!packagePath.startsWith("node_modules/")) continue;
  if (entry.dev) continue;

  const expression = packageLicense(packagePath, entry);
  if (!expression) {
    violations.push(`missing license: ${packagePath.replace("node_modules/", "")}`);
    continue;
  }

  licenseCounts[expression] = (licenseCounts[expression] || 0) + 1;
  if (!isAllowed(expression, packagePath)) {
    violations.push(
      `unreviewed license "${expression}": ${packagePath.replace("node_modules/", "")}`,
    );
  }
}

if (!fs.existsSync(path.join(root, "LICENSE"))) {
  violations.push("missing project LICENSE file");
}

if (!notices) {
  violations.push("missing THIRD_PARTY_LICENSES.md");
} else {
  for (const marker of REQUIRED_NOTICES) {
    if (!notices.includes(marker)) {
      violations.push(`missing attribution in THIRD_PARTY_LICENSES.md: ${marker}`);
    }
  }
}

if (violations.length > 0) {
  console.error(`License audit: ${violations.length} violation(s)\n`);
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

console.log(
  `License audit: OK (${Object.keys(licenseCounts).length} license types checked across production dependencies)`,
);
