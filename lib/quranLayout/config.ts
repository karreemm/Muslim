import { assetUrl, fontSourceList, localAssetUrl } from "@/lib/assets";
import { QURAN_LAYOUT_VERSION } from "./generated";

export { QURAN_LAYOUT_VERSION };

export const QURAN_LAYOUT_BASE = "/layout";
const QURAN_LAYOUT_QUERY = `?v=${QURAN_LAYOUT_VERSION}`;

export const QURAN_LAYOUT_INDEX_PATH = assetUrl(
  `${QURAN_LAYOUT_BASE}/index.json${QURAN_LAYOUT_QUERY}`,
);

export const QURAN_FONT_VERSION = 1;

export function quranPagePath(pageNumber: number) {
  return assetUrl(`${QURAN_LAYOUT_BASE}/pages/${pageNumber}.json${QURAN_LAYOUT_QUERY}`);
}

export function quranPageFontPath(pageNumber: number) {
  return assetUrl(`/fonts/pages/p${pageNumber}.woff2?v=${QURAN_FONT_VERSION}`);
}

export function quranPageFontSource(pageNumber: number): string {
  return fontSourceList(quranPageFontPath(pageNumber));
}

export const QURAN_SURAH_NAMES_FONT_PATH = assetUrl(
  `/fonts/surah-names/sura_names.woff2?v=${QURAN_FONT_VERSION}`,
);

export function quranSurahNamesFontSource(): string {
  return fontSourceList(
    QURAN_SURAH_NAMES_FONT_PATH,
    localAssetUrl(QURAN_SURAH_NAMES_FONT_PATH),
  );
}

export function quranSurahNamesFontFaceCss(): string {
  return `@font-face { font-family: "surahnames"; src: ${quranSurahNamesFontSource()}; font-weight: normal; font-style: normal; font-display: block; }`;
}
