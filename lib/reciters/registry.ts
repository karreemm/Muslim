import registry from "@/data/audio/reciter-registry.json";
import { matchesSearchTokens } from "@/utils/helpers";

export interface ReciterRecord {
  id: string;
  nameAr: string;
  nameEn: string;
  aliasesAr: string[];
  aliasesEn: string[];
  sources: {
    everyAyah: string[];
    mp3quran: number[];
    listenEditionId?: string;
  };
}

export const RECITERS = registry.reciters as ReciterRecord[];

const byId = new Map(RECITERS.map((reciter) => [reciter.id, reciter]));
const byEveryAyahId = new Map<string, ReciterRecord>();
const byMp3QuranId = new Map<number, ReciterRecord>();

for (const reciter of RECITERS) {
  for (const id of reciter.sources.everyAyah) byEveryAyahId.set(id, reciter);
  for (const id of reciter.sources.mp3quran) byMp3QuranId.set(id, reciter);
}

/** Arabic labels for the EveryAyah style values. */
export const STYLE_LABELS_AR: Record<string, string> = {
  Murattal: "المرتل",
  Mujawwad: "المجوّد",
  Teaching: "المعلّم",
  "Mu'allim": "المعلّم",
  Muallim: "المعلّم",
  Mixed: "المنوّع",
};

export function getReciterById(id: string | null | undefined): ReciterRecord | undefined {
  return id ? byId.get(id) : undefined;
}

export function getReciterByEveryAyahId(
  id: string | null | undefined,
): ReciterRecord | undefined {
  return id ? byEveryAyahId.get(id) : undefined;
}

export function getReciterByMp3QuranId(
  id: number | string | null | undefined,
): ReciterRecord | undefined {
  if (id === null || id === undefined || id === "") return undefined;
  return byMp3QuranId.get(Number(id));
}

export function getReciterName(
  reciter: ReciterRecord | string | null | undefined,
  locale: string,
): string | undefined {
  const record = typeof reciter === "string" ? getReciterById(reciter) : reciter;
  if (!record) return undefined;
  return locale === "ar" ? record.nameAr : record.nameEn;
}

/**
 * Resolves a provider id stored in favourites/history to its canonical name.
 * Handles mp3Quran edition ids (`mp3quran.<reciterId>.<moshafId>`) and
 * EveryAyah ids.
 */
export function getReciterNameBySourceId(
  sourceId: string | null | undefined,
  locale: string,
): string | undefined {
  if (!sourceId) return undefined;
  if (sourceId.startsWith("mp3quran.")) {
    return getReciterName(getReciterByMp3QuranId(sourceId.split(".")[1]), locale);
  }
  return getReciterName(getReciterByEveryAyahId(sourceId), locale);
}

/**
 * Canonical name plus an optional provider variant, e.g.
 * `Abdul Basit Abdus-Samad (Murattal)` / `عبدالباسط عبدالصمد (المرتل)`.
 */
export function formatReciterName(
  reciter: ReciterRecord | string | null | undefined,
  locale: string,
  variant?: string | null,
): string | undefined {
  const name = getReciterName(reciter, locale);
  if (!name) return undefined;
  const suffix = variant?.trim();
  return suffix ? `${name} (${suffix})` : name;
}

export function getReciterAliases(
  reciter: ReciterRecord | string | null | undefined,
  locale: string,
): string[] {
  const record = typeof reciter === "string" ? getReciterById(reciter) : reciter;
  if (!record) return [];
  return locale === "ar" ? record.aliasesAr : record.aliasesEn;
}

/** Preferred mp3Quran edition for opening a canonical reciter's listen page. */
export function getListenEditionId(
  reciter: ReciterRecord | string | null | undefined,
): string | undefined {
  const record = typeof reciter === "string" ? getReciterById(reciter) : reciter;
  return record?.sources.listenEditionId;
}

export function getListenEditionIdByEveryAyahId(
  everyAyahId: string | null | undefined,
): string | undefined {
  return getListenEditionId(getReciterByEveryAyahId(everyAyahId));
}

/**
 * Search text for one canonical reciter: canonical names, aliases, and both
 * locales so a query in either language always resolves the same person.
 */
export function getReciterSearchText(
  reciter: ReciterRecord | string | null | undefined,
): string {
  const record = typeof reciter === "string" ? getReciterById(reciter) : reciter;
  if (!record) return "";
  return [record.nameAr, record.nameEn, ...record.aliasesAr, ...record.aliasesEn].join(
    " ",
  );
}

export function reciterMatchesQuery(
  reciter: ReciterRecord | string | null | undefined,
  query: string,
): boolean {
  const record = typeof reciter === "string" ? getReciterById(reciter) : reciter;
  if (!record) return false;
  return matchesSearchTokens(getReciterSearchText(record), query);
}

const collators: Record<string, Intl.Collator> = {
  ar: new Intl.Collator("ar", { sensitivity: "base", numeric: true }),
  en: new Intl.Collator("en", { sensitivity: "base", numeric: true }),
};

/** Locale-aware alphabetical comparison for reciter/station display names. */
export function compareReciterNames(a: string, b: string, locale: string): number {
  return (collators[locale] ?? collators.en).compare(a, b);
}
