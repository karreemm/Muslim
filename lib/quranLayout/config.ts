import { QURAN_LAYOUT_VERSION } from "./generated";

export { QURAN_LAYOUT_VERSION };

export const QURAN_LAYOUT_BASE = "/layout";
const QURAN_LAYOUT_QUERY = `?v=${QURAN_LAYOUT_VERSION}`;

export const QURAN_LAYOUT_INDEX_PATH = `${QURAN_LAYOUT_BASE}/index.json${QURAN_LAYOUT_QUERY}`;

export const QURAN_FONT_VERSION = 1;

export function quranPagePath(pageNumber: number) {
  return `${QURAN_LAYOUT_BASE}/pages/${pageNumber}.json${QURAN_LAYOUT_QUERY}`;
}

export function quranPageFontPath(pageNumber: number) {
  return `/fonts/pages/p${pageNumber}.woff2?v=${QURAN_FONT_VERSION}`;
}

export const QURAN_SURAH_NAMES_FONT_PATH =
  `/fonts/surah-names/sura_names.woff2?v=${QURAN_FONT_VERSION}`;
