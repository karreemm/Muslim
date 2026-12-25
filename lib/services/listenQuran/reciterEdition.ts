import mp3quranCatalog from "@/public/data/listenQuran/mp3quran-catalog.json";
import { LEGACY_RECITER_MAP } from "./mp3quran";
import type { ReciterEditionChoice, ReciterEditionView } from "./mp3quran";
import type { Locale } from "@/lib/i18n";

export interface ReciterEdition {
  id: string;
  reciterId: number;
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
  surahList: number[];
}

const catalogEditions = mp3quranCatalog.editions as ReciterEdition[];

function editionReciterKey(edition: ReciterEdition) {
  return edition.id.split(".")[1] ?? edition.id;
}

export function resolveReciterEdition(id: string): {
  editionId: string;
  edition: ReciterEdition | undefined;
} {
  const editionId = LEGACY_RECITER_MAP[id] ?? id;
  const edition = catalogEditions.find((item) => item.id === editionId);
  return { editionId, edition };
}

/**
 * Localized edition label used in metadata to keep reciter pages unique.
 * Includes rewaya and style, and appends the edition id for the rare upstream
 * duplicates that share the same reciter, rewaya, and style.
 */
export function getReciterEditionLabel(edition: ReciterEdition, locale: Locale): string {
  const rewaya = locale === "ar" ? edition.rewayaAr : edition.rewayaEn;
  const style = locale === "ar" ? edition.styleAr : edition.styleEn;
  const base = [rewaya, style].filter(Boolean).join(" — ");

  const reciterKey = editionReciterKey(edition);
  const duplicateCount = catalogEditions.filter(
    (item) =>
      editionReciterKey(item) === reciterKey &&
      item.rewayaEn === edition.rewayaEn &&
      item.styleEn === edition.styleEn,
  ).length;

  if (!base) return edition.id;
  return duplicateCount > 1 ? `${base} (${edition.id})` : base;
}

/** Minimal serializable edition data needed by the static reciter landing page. */
export function toReciterEditionView(edition: ReciterEdition): ReciterEditionView {
  return {
    id: edition.id,
    reciterId: edition.reciterId,
    nameAr: edition.nameAr,
    nameEn: edition.nameEn,
    rewayaId: edition.rewayaId,
    rewayaAr: edition.rewayaAr,
    rewayaEn: edition.rewayaEn,
    styleKey: edition.styleKey,
    styleAr: edition.styleAr,
    styleEn: edition.styleEn,
    surahTotal: edition.surahTotal,
    surahList: edition.surahList,
  };
}

/** The same reciter's other editions, limited to id/rewaya/style fields. */
export function getOtherReciterEditionChoices(
  edition: ReciterEdition,
): ReciterEditionChoice[] {
  return catalogEditions
    .filter((item) => item.reciterId === edition.reciterId && item.id !== edition.id)
    .map((item) => ({
      id: item.id,
      rewayaId: item.rewayaId,
      rewayaAr: item.rewayaAr,
      rewayaEn: item.rewayaEn,
      styleKey: item.styleKey,
      styleAr: item.styleAr,
      styleEn: item.styleEn,
    }));
}

export function isSurahAvailableInEdition(edition: ReciterEdition, surahNumber: number) {
  return edition.surahList.includes(surahNumber);
}
