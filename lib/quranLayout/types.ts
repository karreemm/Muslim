export type QuranLineType = "ayah" | "basmallah" | "surah_name";

export interface QuranLayoutWord {
  id: number;
  verse_key: string;
  position: number;
  /** Shared by every glyph entry that forms one source word, e.g. "8:6:4". */
  logical_word_key: string;
  code_v2: string;
  text_uthmani: string;
  char_type_name: string;
  line_number: number;
  page_number: number;
}

export interface QuranLayoutLine {
  line_number: number;
  line_type: QuranLineType;
  is_centered: boolean;
  surah_number: number | null;
  words: QuranLayoutWord[];
  /** Set when a page filter removed some words from the original full line. */
  is_partial?: boolean;
}

export interface QuranPageLayout {
  version: string;
  page_number: number;
  lines: QuranLayoutLine[];
}

export interface QuranVerse {
  id: number;
  verse_key: string;
  words: QuranLayoutWord[];
}

export interface QuranWord extends QuranLayoutWord {}

export interface JuzVerseRange {
  surah: number;
  startAyah: number;
  endAyah: number;
}

export interface QuranPageMeta {
  page: number;
  lineCount: number;
  ayahLineCount: number;
  hasSurahName: boolean;
  hasBasmala: boolean;
}

export interface SurahIndexEntry {
  number: number;
  headerPage: number;
  headerLine: number;
  basmalaPage: number | null;
  basmalaLine: number | null;
  startPage: number;
  endPage: number;
  startAyah: number;
  endAyah: number;
  ayahCount: number;
  /** Ayah lines in the surah view, aligned with startPage..endPage. */
  pageLineCounts: number[];
  lineCount: number;
}

export interface JuzIndexEntry {
  number: number;
  startPage: number;
  endPage: number;
  verseRanges: JuzVerseRange[];
  surahs: number[];
  /** Ayah lines in the juz view, aligned with startPage..endPage. */
  pageLineCounts: number[];
  lineCount: number;
}

export interface QuranLayoutIndex {
  version: string;
  source: {
    layout: string;
    words: string;
    layoutSha256: string;
    wordsSha256: string;
    textSource: string;
    logicalWordsSha256: string;
  };
  pageCount: number;
  lineCount: number;
  wordCount: number;
  logicalWordCount: number;
  verseCount: number;
  pages: QuranPageMeta[];
  surahs: SurahIndexEntry[];
  juzs: JuzIndexEntry[];
  verseToPages: Record<string, number[]>;
}

export type QuranPageFilter =
  | { kind: "all" }
  | { kind: "surah"; surahNumber: number }
  | { kind: "juz"; verseRanges: JuzVerseRange[] }
  | {
      kind: "wordKeys";
      wordIds: Set<number>;
      versePositions: Set<string>;
      codeV2: Set<string>;
      surahNumbers: Set<number>;
    };

export interface FilteredQuranPage {
  page: QuranPageLayout;
  lines: QuranLayoutLine[];
  lineOrder: number[];
  verses: QuranVerse[];
  allowedSurahs: Set<number>;
}

export interface VerseChunk {
  verseKey: string | undefined;
  words: QuranLayoutWord[];
}
