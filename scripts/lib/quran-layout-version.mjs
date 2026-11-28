/**
 * Content-addressed versioning for the generated Quran layout.
 *
 * The version is the first 12 hex characters of a SHA-256 over:
 *   - the build script and this helper, so logic changes always produce a new
 *     path even when the generated data happens to be identical;
 *   - every generated page payload and the index payload, with the `version`
 *     field removed so the hash does not depend on itself.
 *
 * Both the build script and the CI validation use this module, so they always
 * agree on how a committed output directory maps to its version.
 */

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const LAYOUT_VERSION_LENGTH = 12;
export const LAYOUT_VERSION_PATTERN = /^[0-9a-f]{12}$/;

const HASH_PREFIX = "quran-layout-v1";
const HASHED_FILES = [
  "scripts/build-quran-layout.mjs",
  "scripts/lib/quran-layout-version.mjs",
  "scripts/lib/quran-logical-words.mjs",
  "scripts/lib/quran-line-progress.mjs",
];

function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortKeysDeep(value[key]);
    }
    return sorted;
  }
  return value;
}

export function stableStringify(value) {
  return JSON.stringify(sortKeysDeep(value));
}

export function pagePayload(page) {
  const { version, ...payload } = page;
  void version;
  return payload;
}

export function indexPayload(index) {
  const { version, ...payload } = index;
  void version;
  return payload;
}

export async function readHashInputs(root) {
  return Promise.all(
    HASHED_FILES.map(async (relative) => {
      const content = await readFile(path.join(root, relative), "utf8");
      // Hash the content, not the checkout's CRLF/LF choice, so a fresh clone
      // and CI agree with the committed version on every platform.
      return content.replace(/\r\n?/g, "\n");
    }),
  );
}

export function computeLayoutHash({ pages, index, scriptSources }) {
  const hash = createHash("sha256");
  hash.update(`${HASH_PREFIX}\n`);

  for (const source of scriptSources) {
    hash.update("script:");
    hash.update(String(source));
    hash.update("\n");
  }

  for (const page of [...pages].sort(
    (a, b) => a.page_number - b.page_number,
  )) {
    hash.update(`page:${page.page_number}:`);
    hash.update(stableStringify(pagePayload(page)));
    hash.update("\n");
  }

  hash.update("index:");
  hash.update(stableStringify(indexPayload(index)));
  hash.update("\n");

  return hash.digest("hex").slice(0, LAYOUT_VERSION_LENGTH);
}
