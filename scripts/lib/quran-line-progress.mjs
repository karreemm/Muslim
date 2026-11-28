/**
 * Derived line progress metadata for the reader.
 *
 * A surah or juz is rendered as a filtered set of ayah lines. These helpers
 * count those lines per page and in total, so the progress bar can use the
 * last visible line instead of the page number.
 */

function parseVerseKey(verseKey) {
  const [surah, ayah] = String(verseKey ?? "").split(":").map(Number);
  return { surah, ayah };
}

export function verseInRanges(verseKey, ranges) {
  const { surah, ayah } = parseVerseKey(verseKey);
  return ranges.some(
    (range) =>
      range.surah === surah &&
      ayah >= range.startAyah &&
      ayah <= range.endAyah,
  );
}

function pageLines(pages, pageNumber) {
  return pages.get(pageNumber) ?? [];
}

export function pageLineCountsForSurah(pages, surah) {
  const counts = [];
  for (let page = surah.startPage; page <= surah.endPage; page += 1) {
    counts.push(
      pageLines(pages, page).filter(
        (line) =>
          line.line_type === "ayah" && line.surah_number === surah.number,
      ).length,
    );
  }
  return counts;
}

export function pageLineCountsForJuz(pages, juz) {
  const counts = [];
  for (let page = juz.startPage; page <= juz.endPage; page += 1) {
    counts.push(
      pageLines(pages, page).filter(
        (line) =>
          line.line_type === "ayah" &&
          line.words.some((word) =>
            verseInRanges(word.verse_key, juz.verseRanges),
          ),
      ).length,
    );
  }
  return counts;
}

export function applyLineProgress(index, pages) {
  for (const surah of index.surahs) {
    const pageLineCounts = pageLineCountsForSurah(pages, surah);
    surah.pageLineCounts = pageLineCounts;
    surah.lineCount = pageLineCounts.reduce((sum, count) => sum + count, 0);
  }

  for (const juz of index.juzs) {
    const pageLineCounts = pageLineCountsForJuz(pages, juz);
    juz.pageLineCounts = pageLineCounts;
    juz.lineCount = pageLineCounts.reduce((sum, count) => sum + count, 0);
  }

  return index;
}
