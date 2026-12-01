import catalog from "@/data/audio/everyayah-catalog.json";
import namesFile from "@/data/audio/everyayah-names.json";
import {
  formatReciterName,
  getReciterByEveryAyahId,
  STYLE_LABELS_AR,
} from "@/lib/reciters/registry";

export interface Reciter {
  id: string;
  NameEn: string;
  NameAr: string;
  audioBitrate: number;
  folder: string;
  style: string;
}

interface CatalogReciter {
  id: string;
  nameEn: string;
  style: string;
  source: { folder: string; bitrate: number };
}

interface NameEntry {
  id: string;
  nameEn: string;
  nameAr: string;
}

const namesById = new Map(
  (namesFile.reciters as NameEntry[]).map((entry) => [entry.id, entry]),
);

export const reciters: Reciter[] = (catalog.reciters as CatalogReciter[])
  .map((reciter) => {
    const names = namesById.get(reciter.id);
    const canonical = getReciterByEveryAyahId(reciter.id);
    const sourceEn = names?.nameEn || reciter.nameEn;
    const sourceAr = names?.nameAr || "";
    const hadStyle = /\([^)]*\)/.test(sourceEn) || /\([^)]*\)/.test(sourceAr);
    return {
      id: reciter.id,
      NameEn:
        formatReciterName(canonical, "en", hadStyle ? reciter.style : undefined) ??
        sourceEn,
      NameAr:
        formatReciterName(
          canonical,
          "ar",
          hadStyle ? (STYLE_LABELS_AR[reciter.style] ?? reciter.style) : undefined,
        ) ?? sourceAr,
      audioBitrate: reciter.source.bitrate,
      folder: reciter.source.folder,
      style: reciter.style,
    };
  })
  .sort((a, b) => a.NameEn.localeCompare(b.NameEn));

const recitersById = new Map(reciters.map((reciter) => [reciter.id, reciter]));

export function getReciter(reciterId: string | null | undefined) {
  return reciterId ? recitersById.get(reciterId) : undefined;
}

export const DEFAULT_RECITER_ID =
  reciters.find((reciter) => reciter.id === "ar.alafasy")?.id ??
  reciters[0]?.id ??
  "ar.alafasy";
