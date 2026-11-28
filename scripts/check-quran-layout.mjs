#!/usr/bin/env node

/**
 * Validate the generated local Quran layout and its page fonts.
 *
 * This intentionally does not repair anything. It fails on structural errors
 * and reports line-width outliers for review.
 *
 * Run with:
 *   node scripts/check-quran-layout.mjs
 */

import { createRequire } from "node:module";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  pageLineCountsForJuz,
  pageLineCountsForSurah,
} from "./lib/quran-line-progress.mjs";
import {
  buildLogicalWordsHash,
  compareLogicalWordKeys,
  groupLogicalWordRuns,
} from "./lib/quran-logical-words.mjs";
import {
  computeLayoutHash,
  LAYOUT_VERSION_PATTERN,
  readHashInputs,
} from "./lib/quran-layout-version.mjs";

const require = createRequire(import.meta.url);
const fontkit = require("next/dist/compiled/@next/font/dist/fontkit").default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LAYOUT_ROOT = path.join(ROOT, "public/layout");
const GENERATED_PATH = path.join(ROOT, "lib/quranLayout/generated.ts");
const FONT_DIR = path.join(ROOT, "public/fonts/pages");

function fail(message) {
  throw new Error(message);
}

function normalizeGlyphs(value) {
  return String(value ?? "").replace(/\s+/g, "");
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function glyphCodePoints(value) {
  return [...normalizeGlyphs(value)].map((character) => character.codePointAt(0));
}

async function resolveLayoutDir() {
  const generated = await readFile(GENERATED_PATH, "utf8");
  const match = /QURAN_LAYOUT_VERSION\s*=\s*"([^"]+)"/.exec(generated);
  if (!match) fail(`${GENERATED_PATH} does not export QURAN_LAYOUT_VERSION`);
  const version = match[1];
  if (!LAYOUT_VERSION_PATTERN.test(version)) {
    fail(`Invalid generated layout version: ${version}`);
  }

  const entries = await readdir(LAYOUT_ROOT, { withFileTypes: true });
  const legacyDirs = entries
    .filter(
      (entry) => entry.isDirectory() && /^v[0-9a-f]+$/.test(entry.name),
    )
    .map((entry) => entry.name)
    .sort();
  if (legacyDirs.length > 0) {
    fail(
      `Legacy versioned layout folder(s) found: ${legacyDirs.join(", ")}. Layout files must live directly under public/layout.`,
    );
  }

  return { version, layoutDir: LAYOUT_ROOT };
}

async function main() {
  const { version, layoutDir } = await resolveLayoutDir();
  const indexPath = path.join(layoutDir, "index.json");
  const pagesDir = path.join(layoutDir, "pages");

  const index = JSON.parse(await readFile(indexPath, "utf8"));
  if (index.version !== version) {
    fail(
      `index.json version ${index.version} does not match generated version ${version}`,
    );
  }
  if (index.pageCount !== 604) fail(`Expected 604 pages, found ${index.pageCount}`);
  if (index.wordCount !== 83668) fail(`Expected 83,668 words, found ${index.wordCount}`);
  if (index.verseCount !== 6236) fail(`Expected 6,236 verses, found ${index.verseCount}`);
  if (index.surahs.length !== 114) fail(`Expected 114 surahs`);
  if (index.juzs.length !== 30) fail(`Expected 30 juz`);
  if (!Array.isArray(index.pages) || index.pages.length !== 604) {
    fail(`Expected 604 page metadata entries`);
  }
  const metaAyahLines = index.pages.reduce(
    (total, page) => total + page.ayahLineCount,
    0,
  );
  if (metaAyahLines !== 8820) fail(`Expected 8,820 page-meta ayah lines`);

  const pages = [];
  const wordIds = [];
  const verseKeys = new Set();
  const logicalWordRecords = [];
  const seenLogicalKeys = new Set();
  let lineCount = 0;
  let ayahLineCount = 0;
  let basmalaLineCount = 0;
  let surahNameLineCount = 0;

  for (let pageNumber = 1; pageNumber <= 604; pageNumber += 1) {
    const page = JSON.parse(
      await readFile(path.join(pagesDir, `${pageNumber}.json`), "utf8"),
    );
    if (page.version !== version) {
      fail(
        `Page ${pageNumber} version ${page.version} does not match generated version ${version}`,
      );
    }
    if (page.page_number !== pageNumber) {
      fail(`Page ${pageNumber} has page_number ${page.page_number}`);
    }
    pages.push(page);

    for (const line of page.lines) {
      lineCount += 1;
      if (line.line_type === "ayah") ayahLineCount += 1;
      else if (line.line_type === "basmallah") basmalaLineCount += 1;
      else if (line.line_type === "surah_name") surahNameLineCount += 1;
      else fail(`Unknown line type ${line.line_type} on page ${pageNumber}`);

      for (const word of line.words) {
        wordIds.push(word.id);
        verseKeys.add(word.verse_key);
        if (word.page_number !== pageNumber) {
          fail(`Word ${word.id} has wrong page_number`);
        }
        if (word.line_number !== line.line_number) {
          fail(`Word ${word.id} has wrong line_number`);
        }
        if (!word.code_v2 || !word.text_uthmani || !word.char_type_name) {
          fail(`Word ${word.id} is missing a required field`);
        }
        if (!word.logical_word_key) {
          fail(`Word ${word.id} is missing logical_word_key`);
        }
      }

      for (const group of groupLogicalWordRuns(line.words)) {
        const key = group[0].logical_word_key;
        const keyParts = String(key).split(":");
        if (keyParts.length !== 3) {
          fail(`Invalid logical_word_key ${key}`);
        }
        if (`${keyParts[0]}:${keyParts[1]}` !== group[0].verse_key) {
          fail(`Logical word ${key} does not match verse ${group[0].verse_key}`);
        }
        if (seenLogicalKeys.has(key)) {
          fail(
            `Logical word ${key} is split across elements or lines (page ${pageNumber} line ${line.line_number})`,
          );
        }
        if (group.some((word) => word.verse_key !== group[0].verse_key)) {
          fail(`Logical word ${key} has a mismatched verse_key`);
        }
        logicalWordRecords.push({
          logical_word_key: key,
          verse_key: group[0].verse_key,
          code_v2: group
            .map((word) => normalizeGlyphs(word.code_v2))
            .join(""),
        });
        seenLogicalKeys.add(key);
      }
    }
  }

  if (lineCount !== 9046) fail(`Expected 9,046 lines, found ${lineCount}`);
  if (ayahLineCount !== 8820) fail(`Expected 8,820 ayah lines`);
  if (basmalaLineCount !== 112) fail(`Expected 112 basmala lines`);
  if (surahNameLineCount !== 114) fail(`Expected 114 surah-name lines`);
  if (verseKeys.size !== 6236) fail(`Expected 6,236 verses, found ${verseKeys.size}`);

  if (wordIds.length !== 83668) fail(`Expected 83,668 word references`);
  for (let indexPosition = 0; indexPosition < wordIds.length; indexPosition += 1) {
    if (wordIds[indexPosition] !== indexPosition + 1) {
      fail(
        `Word order/id mismatch at ${indexPosition + 1}: ${wordIds[indexPosition]}`,
      );
    }
  }

  if (typeof index.logicalWordCount !== "number") {
    fail("index.json is missing logicalWordCount");
  }
  if (logicalWordRecords.length !== index.logicalWordCount) {
    fail(
      `Expected ${index.logicalWordCount} logical words, found ${logicalWordRecords.length}`,
    );
  }

  const observedLogicalKeys = logicalWordRecords.map(
    (record) => record.logical_word_key,
  );
  const sortedLogicalKeys = [...observedLogicalKeys].sort(
    compareLogicalWordKeys,
  );
  if (
    observedLogicalKeys.some(
      (key, indexPosition) => key !== sortedLogicalKeys[indexPosition],
    )
  ) {
    fail("Logical word order does not match the source word order");
  }

  const logicalWordsSha256 = buildLogicalWordsHash(logicalWordRecords);
  if (logicalWordsSha256 !== index.source?.logicalWordsSha256) {
    fail(
      `Logical word hash mismatch: index.json says ${index.source?.logicalWordsSha256}, committed pages hash to ${logicalWordsSha256}`,
    );
  }

  const pagesMap = new Map(pages.map((page) => [page.page_number, page.lines]));
  for (const surah of index.surahs) {
    const counts = pageLineCountsForSurah(pagesMap, surah);
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (
      JSON.stringify(counts) !== JSON.stringify(surah.pageLineCounts) ||
      total !== surah.lineCount
    ) {
      fail(`Surah ${surah.number} line progress metadata is out of date`);
    }
  }
  for (const juz of index.juzs) {
    const counts = pageLineCountsForJuz(pagesMap, juz);
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (
      JSON.stringify(counts) !== JSON.stringify(juz.pageLineCounts) ||
      total !== juz.lineCount
    ) {
      fail(`Juz ${juz.number} line progress metadata is out of date`);
    }
  }

  const scriptSources = await readHashInputs(ROOT);
  const computedVersion = computeLayoutHash({
    pages,
    index,
    scriptSources,
  });
  if (computedVersion !== version) {
    fail(
      `Layout hash mismatch: generated.ts says ${version}, committed output hashes to ${computedVersion}. Run npm run build:quran-layout.`,
    );
  }

  const missingGlyphs = [];
  const widthOutliers = [];

  for (const page of pages) {
    const fontPath = path.join(FONT_DIR, `p${page.page_number}.woff2`);
    const font = fontkit(await readFile(fontPath));
    const lineWidths = [];

    for (const line of page.lines) {
      if (line.line_type !== "ayah" || line.is_centered) continue;

      let width = 0;
      for (const word of line.words) {
        for (const codePoint of glyphCodePoints(word.code_v2)) {
          const glyph = font.glyphForCodePoint(codePoint);
          if (!glyph || glyph.id === 0) {
            missingGlyphs.push({
              page: page.page_number,
              line: line.line_number,
              word_id: word.id,
              character: String.fromCodePoint(codePoint),
              code_point: `U+${codePoint.toString(16).toUpperCase()}`,
            });
            continue;
          }
          width += glyph.advanceWidth;
        }
      }
      lineWidths.push({ line: line.line_number, width });
    }

    if (lineWidths.length === 0) continue;
    const pageMedian = median(lineWidths.map((entry) => entry.width));
    if (pageMedian <= 0) continue;

    for (const entry of lineWidths) {
      const difference = Math.abs(entry.width - pageMedian) / pageMedian;
      if (difference > 0.04) {
        widthOutliers.push({
          page: page.page_number,
          line: entry.line,
          median: pageMedian,
          width: entry.width,
          difference,
        });
      }
    }
  }

  if (missingGlyphs.length > 0) {
    fail(
      `Missing font glyphs: ${JSON.stringify(missingGlyphs.slice(0, 20), null, 2)}`,
    );
  }

  const report = {
    version,
    pageCount: index.pageCount,
    lineCount,
    ayahLineCount,
    basmalaLineCount,
    surahNameLineCount,
    wordCount: wordIds.length,
    logicalWordCount: logicalWordRecords.length,
    verseCount: verseKeys.size,
    missingGlyphs,
    widthOutlierCount: widthOutliers.length,
    widthOutliers,
  };

  await writeFile(
    path.join(layoutDir, "validation-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        version,
        pages: report.pageCount,
        lines: report.lineCount,
        words: report.wordCount,
        logicalWords: report.logicalWordCount,
        verses: report.verseCount,
        missingGlyphs: missingGlyphs.length,
        widthOutliers: widthOutliers.length,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
