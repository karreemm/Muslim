/**
 * Helpers for logical Quran words.
 *
 * A logical word is the word boundary from the Quran.com source text. The QUL
 * glyph layout can store one logical word as several consecutive glyph entries
 * (for example بَعْدَ مَا). The build records a shared `logical_word_key` on
 * those entries so the renderer can keep them in one element without knowing
 * any specific verse.
 */

import { createHash } from "node:crypto";
import { stableStringify } from "./quran-layout-version.mjs";

export function parseLogicalWordKey(key) {
  const [surah, ayah, position] = String(key ?? "")
    .split(":")
    .map(Number);
  return { surah, ayah, position };
}

export function compareLogicalWordKeys(a, b) {
  const left = parseLogicalWordKey(a);
  const right = parseLogicalWordKey(b);
  return (
    left.surah - right.surah ||
    left.ayah - right.ayah ||
    left.position - right.position
  );
}

export function groupLogicalWordRuns(words) {
  const groups = [];
  for (const word of words) {
    const current = groups.at(-1);
    if (current && current[0].logical_word_key === word.logical_word_key) {
      current.push(word);
    } else {
      groups.push([word]);
    }
  }
  return groups;
}

export function buildLogicalWordsHash(records) {
  const canonical = Array.from(records)
    .map((record) => ({
      logical_word_key: record.logical_word_key,
      verse_key: record.verse_key,
      code_v2: String(record.code_v2 ?? "").replace(/\s+/g, ""),
    }))
    .sort((a, b) => compareLogicalWordKeys(a.logical_word_key, b.logical_word_key));

  return createHash("sha256").update(stableStringify(canonical)).digest("hex");
}
