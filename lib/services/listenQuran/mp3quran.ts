import {
  getReciterByMp3QuranId,
  getReciterName,
  getReciterSearchText,
} from "@/lib/reciters/registry";

export interface Mp3QuranEdition {
  id: string;
  reciterId: number;
  moshafId: number;
  nameAr: string;
  nameEn: string;
  rewayaId: number;
  rewayaAr: string;
  rewayaEn: string;
  styleKey: string;
  styleAr: string;
  styleEn: string;
  server: string;
  surahTotal: number;
  durationOverrides?: Record<string, number>;
  surahList: number[];
  status: string;
  notes: string;
}

export interface Mp3QuranRewaya {
  id: number;
  nameAr: string;
  nameEn: string;
}

export interface Mp3QuranStyle {
  key: string;
  nameAr: string;
  nameEn: string;
}

export type ReciterEditionView = Pick<
  Mp3QuranEdition,
  | "id"
  | "reciterId"
  | "nameAr"
  | "nameEn"
  | "rewayaId"
  | "rewayaAr"
  | "rewayaEn"
  | "styleKey"
  | "styleAr"
  | "styleEn"
  | "surahTotal"
  | "surahList"
>;

/** Compact option passed for switching between a reciter's editions. */
export interface ReciterEditionChoice {
  id: string;
  rewayaId: number;
  rewayaAr: string;
  rewayaEn: string;
  styleKey: string;
  styleAr: string;
  styleEn: string;
}

/**
 * Same selection order the landing page used before: exact rewaya+style,
 * then same rewaya, then same style. Returns undefined if nothing matches.
 */
export function pickReciterEdition(
  choices: ReciterEditionChoice[],
  rewayaId: number,
  styleKey: string,
): ReciterEditionChoice | undefined {
  return (
    choices.find(
      (item) => item.rewayaId === rewayaId && item.styleKey === styleKey,
    ) ??
    choices.find((item) => item.rewayaId === rewayaId) ??
    choices.find((item) => item.styleKey === styleKey)
  );
}

export interface Mp3QuranCatalog {
  generatedAt: string;
  provider: string;
  excludedReciterIds: number[];
  rewayat: Mp3QuranRewaya[];
  styles: Mp3QuranStyle[];
  editions: Mp3QuranEdition[];
}

export const MP3QURAN_CATALOG_PATH = "/data/listenQuran/mp3quran-catalog.json";

export const DEFAULT_REWAYA_ID = 1;
export const DEFAULT_STYLE_KEY = "murattal";
export const DEFAULT_EDITION_ID = "mp3quran.123.123";

/**
 * Old Listen links used AlQuran Cloud ids. Keep them working by pointing each
 * one at the matching mp3Quran edition (Hafs, murattal where available).
 */
export const LEGACY_RECITER_MAP: Record<string, string> = {
  "ar.abdullahbasfar": "mp3quran.60.60",
  "ar.abdurrahmaansudais": "mp3quran.54.54",
  "ar.shaatree": "mp3quran.4.4",
  "ar.ahmedajamy": "mp3quran.5.5",
  "ar.alafasy": "mp3quran.123.123",
  "ar.hanirifai": "mp3quran.89.89",
  "ar.husarymujawwad": "mp3quran.118.119",
  "ar.hudhaify": "mp3quran.74.74",
  "ar.ibrahimakhbar": "mp3quran.1.1",
  "ar.mahermuaiqly": "mp3quran.102.102",
  "ar.muhammadayyoub": "mp3quran.109.109",
  "ar.muhammadjibreel": "mp3quran.111.111",
  "ar.saoodshuraym": "mp3quran.31.31",
  "ar.minshawi": "mp3quran.112.112",
};

export function editionName(edition: Mp3QuranEdition, language: string) {
  return language === "ar" ? edition.nameAr : edition.nameEn;
}

/**
 * Canonical reciter name for an edition, independent of the provider spelling.
 * Falls back to the catalog name if an edition is not mapped.
 */
export function editionReciterName(
  edition: Pick<Mp3QuranEdition, "reciterId" | "nameAr" | "nameEn">,
  language: string,
) {
  const reciter = getReciterByMp3QuranId(edition.reciterId);
  return (
    getReciterName(reciter, language) ??
    (language === "ar" ? edition.nameAr : edition.nameEn)
  );
}

/** Search text including canonical names, aliases, rewaya, and style. */
export function editionSearchText(edition: Mp3QuranEdition) {
  return [
    getReciterSearchText(getReciterByMp3QuranId(edition.reciterId)),
    edition.nameAr,
    edition.nameEn,
    edition.rewayaAr,
    edition.rewayaEn,
    edition.styleAr,
    edition.styleEn,
  ].join(" ");
}

export function availableSurahs(
  edition: Pick<Mp3QuranEdition, "surahList">,
) {
  return [...edition.surahList].sort((a, b) => a - b);
}

export function surahAudioUrl(edition: Mp3QuranEdition, surah: number) {
  const base = edition.server.endsWith("/") ? edition.server : `${edition.server}/`;
  return `${base}${String(surah).padStart(3, "0")}.mp3`;
}

export function findEdition(catalog: Mp3QuranCatalog, id: string) {
  const direct = catalog.editions.find((edition) => edition.id === id);
  if (direct) return direct;
  const mapped = LEGACY_RECITER_MAP[id];
  if (mapped) {
    return catalog.editions.find((edition) => edition.id === mapped);
  }
  return undefined;
}
