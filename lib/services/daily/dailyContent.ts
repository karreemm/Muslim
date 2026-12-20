import ayahFile from "@/data/daily/ayah-of-the-day.json";
import hadithFile from "@/data/daily/hadith-of-the-day.json";
import zekrFile from "@/data/daily/zekr-of-the-day.json";
import {
  getAzkarCategory,
  type AzkarItem,
  type LocalizedText,
} from "@/lib/services/azkar/GetAzkar";

export type DailyType = "ayah" | "zekr" | "hadith";

export interface DailyAyah {
  id: number;
  surah_number: number;
  ayah_number: number;
  surah_name_ar: string;
  surah_name_en: string;
  text_ar: string;
  translation_en: string;
  theme: string;
  reference: string;
  page: number;
  code_v2?: string[];
}

export interface DailyHadith {
  id: number;
  collection: string;
  bookSlug: string;
  chapterNumber: string;
  hadith_number: number;
  reference: string;
  narrator: string;
  text_ar: string;
  text_en: string;
  theme: string;
  grade: string;
  is_long: boolean;
}

export interface DailyZekrRef {
  c: string;
  i: number;
  t?: string;
}

interface DailyZekrFile {
  pool: DailyZekrRef[];
  fridayPool: DailyZekrRef[];
}

export interface ResolvedDailyZekr {
  categoryId: string;
  categoryTitle: LocalizedText;
  item: AzkarItem;
}

export type DailyCardPayload =
  | { type: "ayah"; ayah: DailyAyah }
  | { type: "hadith"; hadith: DailyHadith }
  | { type: "zekr"; ref: DailyZekrRef };

export interface ResolvedDailyRouteItem {
  type: DailyType;
  payload: DailyCardPayload;
  titleKey: "daily.ayahTitle" | "daily.zekrTitle" | "daily.hadithTitle";
  reference: string;
  description: string;
  path: string;
}

const AYAH_DATA = ayahFile as unknown as DailyAyah[];
const HADITH_DATA = hadithFile as unknown as DailyHadith[];
const ZEKR_DATA = zekrFile as unknown as DailyZekrFile;

const AYAH_BY_ID = new Map(AYAH_DATA.map((item) => [item.id, item]));
const HADITH_BY_ID = new Map(HADITH_DATA.map((item) => [item.id, item]));

export const DAILY_TYPES: readonly DailyType[] = ["ayah", "zekr", "hadith"];

const DAY_MS = 24 * 60 * 60 * 1000;

function positiveMod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

export function isDailyType(value: string): value is DailyType {
  return (DAILY_TYPES as readonly string[]).includes(value);
}

export function parseDailyDateKey(dateKey: string): {
  dayIndex: number;
  weekday: number;
} {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateKey.trim());
  if (!match) {
    throw new Error(`Invalid daily date key: ${dateKey}`);
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid daily date key: ${dateKey}`);
  }

  return {
    dayIndex: Math.floor(ms / DAY_MS),
    weekday: date.getUTCDay(),
  };
}

export function dateKeyToDayIndex(dateKey: string): number {
  return parseDailyDateKey(dateKey).dayIndex;
}

export function getDailyAyahForDate(dateKey: string): DailyAyah {
  const dayIndex = dateKeyToDayIndex(dateKey);
  return AYAH_DATA[positiveMod(dayIndex, AYAH_DATA.length)];
}

export function getDailyHadithForDate(dateKey: string): DailyHadith {
  const dayIndex = dateKeyToDayIndex(dateKey);
  return HADITH_DATA[positiveMod(dayIndex, HADITH_DATA.length)];
}

export function getDailyZekrForDate(dateKey: string): DailyZekrRef {
  const { dayIndex, weekday } = parseDailyDateKey(dateKey);
  if (weekday === 5) {
    const weekIndex = Math.floor(dayIndex / 7);
    return ZEKR_DATA.fridayPool[
      positiveMod(weekIndex, ZEKR_DATA.fridayPool.length)
    ];
  }

  return ZEKR_DATA.pool[positiveMod(dayIndex, ZEKR_DATA.pool.length)];
}

function parseNumericId(id: string | number): number | null {
  const raw = String(id).trim();
  if (!/^\d+$/.test(raw)) return null;
  const numeric = Number(raw);
  return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : null;
}

export function getDailyAyahById(id: string | number): DailyAyah | null {
  const numeric = parseNumericId(id);
  if (numeric === null) return null;
  return AYAH_BY_ID.get(numeric) ?? null;
}

export function getDailyHadithById(id: string | number): DailyHadith | null {
  const numeric = parseNumericId(id);
  if (numeric === null) return null;
  return HADITH_BY_ID.get(numeric) ?? null;
}

export function formatDailyZekrId(ref: Pick<DailyZekrRef, "c" | "i">): string {
  return `${ref.c}:${ref.i}`;
}

export function parseDailyZekrId(
  id: string,
): { categoryId: string; itemId: number } | null {
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    return null;
  }

  const match = /^(.+):(\d+)$/.exec(decoded.trim());
  if (!match) return null;

  const categoryId = match[1].trim();
  const itemId = Number(match[2]);
  if (!categoryId || !Number.isSafeInteger(itemId) || itemId <= 0) {
    return null;
  }

  return { categoryId, itemId };
}

export function resolveDailyZekrById(
  id: string,
  locale: string,
): ResolvedDailyZekr | null {
  const parsed = parseDailyZekrId(id);
  if (!parsed) return null;

  const category = getAzkarCategory(parsed.categoryId, locale);
  if (!category) return null;

  const item = category.items.find(
    (entry) => entry.id === parsed.itemId || entry.number === parsed.itemId,
  );
  if (!item) return null;

  return {
    categoryId: category.id,
    categoryTitle: category.title,
    item,
  };
}

export function getDailySharePath(type: DailyType, id: string | number): string {
  return `/daily/${type}/${encodeURIComponent(String(id))}`;
}

function getDailyTypeTitleKey(
  type: DailyType,
): "daily.ayahTitle" | "daily.zekrTitle" | "daily.hadithTitle" {
  if (type === "ayah") return "daily.ayahTitle";
  if (type === "hadith") return "daily.hadithTitle";
  return "daily.zekrTitle";
}

export function resolveDailyRouteItem(
  type: DailyType,
  id: string,
  locale: string,
): ResolvedDailyRouteItem | null {
  const titleKey = getDailyTypeTitleKey(type);

  if (type === "ayah") {
    const ayah = getDailyAyahById(id);
    if (!ayah) return null;
    return {
      type,
      payload: { type: "ayah", ayah },
      titleKey,
      reference: ayah.reference,
      description:
        locale === "ar" ? ayah.text_ar : ayah.translation_en || ayah.text_ar,
      path: getDailySharePath("ayah", ayah.id),
    };
  }

  if (type === "hadith") {
    const hadith = getDailyHadithById(id);
    if (!hadith) return null;
    return {
      type,
      payload: { type: "hadith", hadith },
      titleKey,
      reference: hadith.reference,
      description:
        locale === "ar" ? hadith.text_ar : hadith.text_en || hadith.text_ar,
      path: getDailySharePath("hadith", hadith.id),
    };
  }

  const zekr = resolveDailyZekrById(id, locale);
  if (!zekr) return null;
  const ref: DailyZekrRef = { c: zekr.categoryId, i: zekr.item.id };
  const reference = zekr.categoryTitle[locale === "ar" ? "ar" : "en"];
  const description =
    locale === "ar"
      ? zekr.item.content
      : zekr.item.translationEn || zekr.item.content;

  return {
    type,
    payload: { type: "zekr", ref },
    titleKey,
    reference,
    description,
    path: getDailySharePath("zekr", formatDailyZekrId(ref)),
  };
}
