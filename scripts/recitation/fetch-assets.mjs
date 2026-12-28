#!/usr/bin/env node
/**
 * Fetch the pinned Tilawa v3 assets and v5 pronunciation verifier for the
 * recitation feature.
 *
 * - Model, reference, and verifier hashes are checked against the installed
 *   `@tilawa/core` package, not a remote manifest.
 * - The ORT WASM-only runtime is copied from `node_modules/onnxruntime-web`.
 * - Existing files are skipped when their hash matches.
 *
 * Usage:
 *   node scripts/recitation/fetch-assets.mjs --tier lite
 *   node scripts/recitation/fetch-assets.mjs --tier full
 *   node scripts/recitation/fetch-assets.mjs --tier both
 *   RECITATION_FETCH_ASSETS=1 node scripts/recitation/fetch-assets.mjs --if-enabled
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL_REGISTRY, REFERENCE } from "@tilawa/core";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT_DIR = path.join(REPO_ROOT, "public/tilawa/v3");
const CACHE_DIR = path.join(os.homedir(), ".cache/tilawa");
const ASSET_BASE = "https://tilawa.dev/v3/";
const ORT_VERSION = "1.30.0";
const ORT_FILES = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"];

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const tierArg = argValue("--tier", "lite");
const ifEnabled = process.argv.includes("--if-enabled");
const tiers =
  tierArg === "both" ? ["lite", "full"] : tierArg === "lite" || tierArg === "full" ? [tierArg] : null;

if (!tiers) {
  console.error(`Unknown --tier "${tierArg}". Use lite, full, or both.`);
  process.exit(1);
}

if (ifEnabled) {
  const remoteAssetBase = (process.env.NEXT_PUBLIC_RECITATION_ASSET_BASE || "").trim();
  const usesExternalBase = /^https?:\/\//i.test(remoteAssetBase);
  if (process.env.RECITATION_FETCH_ASSETS !== "1" || usesExternalBase) {
    console.log(
      usesExternalBase
        ? `Recitation assets: external asset base configured; skipping public copy.`
        : "Recitation assets: skipped (set RECITATION_FETCH_ASSETS=1 to fetch).",
    );
    process.exit(0);
  }
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function ensureDirFor(file) {
  await mkdir(path.dirname(file), { recursive: true });
}

async function matches(file, expected) {
  try {
    const bytes = await readFile(file);
    return bytes.length === expected.bytes && sha256(bytes) === expected.sha256;
  } catch {
    return false;
  }
}

async function writeVerified(file, bytes, expected, label) {
  if (bytes.length !== expected.bytes) {
    throw new Error(
      `${label}: expected ${expected.bytes} bytes, got ${bytes.length}`,
    );
  }
  const digest = sha256(bytes);
  if (digest !== expected.sha256) {
    throw new Error(`${label}: sha256 mismatch (got ${digest})`);
  }
  await ensureDirFor(file);
  await writeFile(file, bytes);
  console.log(`wrote ${path.relative(REPO_ROOT, file)} (${bytes.length} bytes)`);
}

async function fetchBytes(url, expected, label) {
  console.log(`fetching ${label} from ${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${label}: HTTP ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function fetchTier(tierName) {
  const tier = MODEL_REGISTRY.tiers.find((entry) => entry.tier === tierName);
  if (!tier) throw new Error(`Tier ${tierName} is not in MODEL_REGISTRY`);

  const relative = path.join(tier.base, "model.onnx");
  const destination = path.join(OUT_DIR, relative);
  const expected = { bytes: tier.bytes, sha256: tier.sha256 };
  const label = `${tier.id}@${tier.version}`;

  if (await matches(destination, expected)) {
    console.log(`cached ${path.relative(REPO_ROOT, destination)}`);
    return;
  }

  const cachePath = path.join(CACHE_DIR, `${tier.id}@${tier.version}`, "model.onnx");
  if (existsSync(cachePath)) {
    const cached = new Uint8Array(await readFile(cachePath));
    if (cached.length === expected.bytes && sha256(cached) === expected.sha256) {
      await ensureDirFor(destination);
      await copyFile(cachePath, destination);
      console.log(`copied ${path.relative(REPO_ROOT, destination)} from cache`);
      return;
    }
  }

  const bytes = await fetchBytes(`${ASSET_BASE}${relative.replaceAll(path.sep, "/")}`, expected, label);
  await writeVerified(destination, bytes, expected, label);
}

async function fetchReference() {
  const destination = path.join(OUT_DIR, REFERENCE.path);
  const expected = { bytes: REFERENCE.bytes, sha256: REFERENCE.sha256 };
  const bundled = path.join(
    REPO_ROOT,
    "node_modules/@tilawa/core/assets/ref-v3.json",
  );

  if (await matches(destination, expected)) {
    console.log(`cached ${path.relative(REPO_ROOT, destination)}`);
    return;
  }

  if (existsSync(bundled)) {
    const bytes = new Uint8Array(await readFile(bundled));
    if (bytes.length === expected.bytes && sha256(bytes) === expected.sha256) {
      await ensureDirFor(destination);
      await copyFile(bundled, destination);
      console.log(`copied ${path.relative(REPO_ROOT, destination)} from package`);
      return;
    }
  }

  const bytes = await fetchBytes(`${ASSET_BASE}${REFERENCE.path}`, expected, REFERENCE.version);
  await writeVerified(destination, bytes, expected, REFERENCE.version);
}

async function fetchVerifier() {
  const verifier = MODEL_REGISTRY.verifier;
  if (!verifier) return;

  const relative = path.join(verifier.base, verifier.file);
  const destination = path.join(OUT_DIR, relative);
  const expected = { bytes: verifier.bytes, sha256: verifier.sha256 };
  const label = `${verifier.id}@${verifier.version}`;

  if (await matches(destination, expected)) {
    console.log(`cached ${path.relative(REPO_ROOT, destination)}`);
    return;
  }

  const cachePath = path.join(
    CACHE_DIR,
    `${verifier.id}@${verifier.version}`,
    verifier.file,
  );
  if (existsSync(cachePath)) {
    const cached = new Uint8Array(await readFile(cachePath));
    if (cached.length === expected.bytes && sha256(cached) === expected.sha256) {
      await ensureDirFor(destination);
      await copyFile(cachePath, destination);
      console.log(`copied ${path.relative(REPO_ROOT, destination)} from cache`);
      return;
    }
  }

  const bytes = await fetchBytes(
    `${ASSET_BASE}${relative.replaceAll(path.sep, "/")}`,
    expected,
    label,
  );
  await ensureDirFor(cachePath);
  await writeFile(cachePath, bytes);
  await writeVerified(destination, bytes, expected, label);
}

async function copyOrt() {
  const sourceDir = path.join(REPO_ROOT, "node_modules/onnxruntime-web/dist");
  const destinationDir = path.join(
    OUT_DIR,
    "runtime/ort",
    ORT_VERSION,
  );

  for (const file of ORT_FILES) {
    const source = path.join(sourceDir, file);
    if (!existsSync(source)) throw new Error(`Missing ${source}`);
    await mkdir(destinationDir, { recursive: true });
    await copyFile(source, path.join(destinationDir, file));
    console.log(`copied ${path.relative(REPO_ROOT, path.join(destinationDir, file))}`);
  }
}

async function writeNotice() {
  const notice = `# Tilawa v3 assets and v5 verifier

These files are the unmodified int8 weights for the v3 tracker models and the
v5 word verifier, the reference for \`@tilawa/core@2.5.1\`, plus the ONNX
Runtime WASM-only runtime.

- Tilawa SDK code: MIT.
- Tilawa v3 model weights and v5 word verifier weights: MIT. Credit
  "Tilawa (tilawa.dev)" and keep the training-source notices in Tilawa's
  NOTICE.
- \`ref-v3.json\`: MIT, derived from Tanzil Uthmani text; credit Tanzil.
- ONNX Runtime: MIT.

No audio is stored here. See the host project's THIRD_PARTY_LICENSES.md for
the full notices.
`;
  await writeFile(path.join(OUT_DIR, "NOTICE.md"), notice, "utf8");
  console.log(`wrote ${path.relative(REPO_ROOT, path.join(OUT_DIR, "NOTICE.md"))}`);
}

await mkdir(OUT_DIR, { recursive: true });
for (const tier of tiers) {
  await fetchTier(tier);
}
await fetchReference();
await fetchVerifier();
await copyOrt();
await writeNotice();

console.log("Recitation assets ready.");
console.log("Approx first-load size:");
console.log(
  "  lite: ~50 MB (model 24.9 MB + verifier 2.3 MB + reference 8.5 MB + ORT 14.2 MB)",
);
console.log(
  "  full: ~93 MB (model 68.1 MB + verifier 2.3 MB + reference 8.5 MB + ORT 14.2 MB)",
);
