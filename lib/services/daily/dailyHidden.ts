import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import type { DailyType } from "./dailyContent";

export type DailyHiddenMap = Partial<Record<DailyType, string>>;

export function isHiddenOnDate(
  hidden: DailyHiddenMap,
  type: DailyType,
  dateKey: string,
): boolean {
  return hidden[type] === dateKey;
}

export function markHiddenOnDate(
  hidden: DailyHiddenMap,
  type: DailyType,
  dateKey: string,
): DailyHiddenMap {
  return { ...hidden, [type]: dateKey };
}

export function clearHiddenType(
  hidden: DailyHiddenMap,
  type: DailyType,
): DailyHiddenMap {
  const next = { ...hidden };
  delete next[type];
  return next;
}

export function sanitizeDailyHidden(value: unknown): DailyHiddenMap {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  const result: DailyHiddenMap = {};

  for (const type of ["ayah", "zekr", "hadith"] as const) {
    const dateKey = record[type];
    if (typeof dateKey === "string" && /^\d{2}-\d{2}-\d{4}$/.test(dateKey)) {
      result[type] = dateKey;
    }
  }

  return result;
}

export function readDailyHidden(): DailyHiddenMap {
  return sanitizeDailyHidden(readJSON<unknown>(STORAGE_KEYS.dailyHidden, {}));
}

export function writeDailyHidden(hidden: DailyHiddenMap): void {
  writeJSON(STORAGE_KEYS.dailyHidden, hidden);
}
