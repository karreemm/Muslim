#!/usr/bin/env node
/**
 * Recitation network guard.
 *
 * The engine, audio, and matching layers must not call the network directly.
 * Model assets are loaded by the dedicated model loader / Tilawa SDK. This
 * check fails CI if a direct network API appears in the guarded folders.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const guarded = [
  "lib/recitation/engine",
  "lib/recitation/audio",
  "lib/recitation/matching",
];
const allowed = new Set(["lib/recitation/engine/modelLoader.ts"]);
const patterns = [
  { label: "fetch(", regex: /\bfetch\s*\(/ },
  { label: "XMLHttpRequest", regex: /\bXMLHttpRequest\b/ },
  { label: "sendBeacon", regex: /\bsendBeacon\b/ },
  { label: "WebSocket", regex: /\bWebSocket\b/ },
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const violations = [];
for (const relative of guarded) {
  for (const file of walk(path.join(root, relative))) {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    if (allowed.has(rel)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const pattern of patterns) {
      if (pattern.regex.test(text)) {
        violations.push(`${rel}: ${pattern.label}`);
      }
    }
  }
}

if (violations.length === 0) {
  console.log("Recitation network guard: OK");
  process.exit(0);
}

console.error("Recitation network guard: direct network access found");
for (const violation of violations) console.error(`- ${violation}`);
process.exit(1);
