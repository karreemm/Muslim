import type { MaddDetail, PronunciationErrorClass } from "@tilawa/core";
import { isPronunciationErrorClass } from "@/lib/recitation/matching/pronunciation";
import { readJSON, writeJSON } from "@/lib/storage";

export const RECITATION_HISTORY_KEY = "recitationHistory:v1";
export const RECITATION_HISTORY_LIMIT = 50;

export type HistoryMistakeType = "wrong" | "missed" | "extra" | "unclear";

export interface RecitationHistoryMistake {
  key: string;
  ayah: number;
  index: number;
  type: HistoryMistakeType;
  expectedText?: string;
}

export interface RecitationHistoryPronunciationNote {
  key: string;
  ayah: number;
  index: number;
  errorClass: PronunciationErrorClass;
  expectedText?: string;
  expected?: string;
  observed?: string;
  madd?: MaddDetail;
}

export interface RecitationHistoryBreakdown {
  correct: number;
  unclear: number;
  wrong: number;
  missed: number;
  extra: number;
  notAttempted: number;
  hints: number;
  total: number;
}

export interface RecitationHistoryEntry {
  v: 1;
  id: string;
  at: string;
  surah: number;
  fromAyah: number;
  toAyah: number;
  mode: "full" | "range";
  score: number | null;
  breakdown: RecitationHistoryBreakdown;
  incomplete: boolean;
  mistakes: RecitationHistoryMistake[];
  /** Absent on entries saved before V5 pronunciation hints existed. */
  pronunciationNotes?: RecitationHistoryPronunciationNote[];
}

export type HistorySort = "date" | "accuracy" | "length";
export type HistoryStatusFilter = "all" | "complete" | "incomplete";

export interface HistoryStats {
  sessions: number;
  surahs: number;
  averageAccuracy: number | null;
  attemptedWords: number;
  totalMistakes: number;
  fullSurahs: number;
  ranges: number;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isBreakdown(value: unknown): value is RecitationHistoryBreakdown {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return [
    "correct",
    "unclear",
    "wrong",
    "missed",
    "extra",
    "notAttempted",
    "hints",
    "total",
  ].every((key) => isFiniteNumber(entry[key]));
}

function isMistake(value: unknown): value is RecitationHistoryMistake {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.key === "string" &&
    isFiniteNumber(entry.ayah) &&
    isFiniteNumber(entry.index) &&
    ["wrong", "missed", "extra", "unclear"].includes(String(entry.type))
  );
}

function isMaddDetail(value: unknown): value is MaddDetail {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  const expected = entry.expected;
  return (
    isFiniteNumber(entry.held) &&
    (entry.direction === "short" || entry.direction === "long") &&
    typeof entry.rule === "string" &&
    !!expected &&
    typeof expected === "object" &&
    isFiniteNumber((expected as Record<string, unknown>).min) &&
    isFiniteNumber((expected as Record<string, unknown>).max)
  );
}

function isPronunciationNote(
  value: unknown,
): value is RecitationHistoryPronunciationNote {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.key === "string" &&
    isFiniteNumber(entry.ayah) &&
    isFiniteNumber(entry.index) &&
    typeof entry.errorClass === "string" &&
    isPronunciationErrorClass(entry.errorClass) &&
    (entry.expectedText === undefined ||
      typeof entry.expectedText === "string") &&
    (entry.expected === undefined || typeof entry.expected === "string") &&
    (entry.observed === undefined || typeof entry.observed === "string") &&
    (entry.madd === undefined || isMaddDetail(entry.madd))
  );
}

export function isHistoryEntry(
  value: unknown,
): value is RecitationHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;

  return (
    entry.v === 1 &&
    typeof entry.id === "string" &&
    typeof entry.at === "string" &&
    !Number.isNaN(Date.parse(entry.at)) &&
    isFiniteNumber(entry.surah) &&
    entry.surah >= 1 &&
    entry.surah <= 114 &&
    isFiniteNumber(entry.fromAyah) &&
    isFiniteNumber(entry.toAyah) &&
    entry.fromAyah >= 1 &&
    entry.toAyah >= entry.fromAyah &&
    (entry.mode === "full" || entry.mode === "range") &&
    (entry.score === null ||
      (isFiniteNumber(entry.score) &&
        entry.score >= 0 &&
        entry.score <= 100)) &&
    typeof entry.incomplete === "boolean" &&
    isBreakdown(entry.breakdown) &&
    Array.isArray(entry.mistakes) &&
    entry.mistakes.every(isMistake) &&
    (entry.pronunciationNotes === undefined ||
      (Array.isArray(entry.pronunciationNotes) &&
        entry.pronunciationNotes.every(isPronunciationNote)))
  );
}

export function readRecitationHistory(): RecitationHistoryEntry[] {
  const value = readJSON<unknown[]>(
    RECITATION_HISTORY_KEY,
    [],
    (candidate): candidate is unknown[] => Array.isArray(candidate),
  );

  return value
    .filter(isHistoryEntry)
    .filter((entry) => historyAttemptedWords(entry) > 0)
    .slice(0, RECITATION_HISTORY_LIMIT);
}

export function writeRecitationHistory(
  entries: RecitationHistoryEntry[],
): void {
  writeJSON(RECITATION_HISTORY_KEY, entries.slice(0, RECITATION_HISTORY_LIMIT));
}

export function addRecitationHistory(
  entry: RecitationHistoryEntry,
): RecitationHistoryEntry[] {
  const attempted = entry.breakdown.total - entry.breakdown.notAttempted;
  if (attempted <= 0) return readRecitationHistory();

  const next = [
    entry,
    ...readRecitationHistory().filter((item) => item.id !== entry.id),
  ].slice(0, RECITATION_HISTORY_LIMIT);
  writeRecitationHistory(next);
  return next;
}

export function deleteRecitationHistoryEntry(
  id: string,
): RecitationHistoryEntry[] {
  const next = readRecitationHistory().filter((entry) => entry.id !== id);
  writeRecitationHistory(next);
  return next;
}

export function clearRecitationHistory(): void {
  writeRecitationHistory([]);
}

export function historyEntryLength(entry: RecitationHistoryEntry): number {
  return entry.toAyah - entry.fromAyah + 1;
}

export function historyAttemptedWords(entry: RecitationHistoryEntry): number {
  return Math.max(0, entry.breakdown.total - entry.breakdown.notAttempted);
}

export function filterRecitationHistory(
  entries: RecitationHistoryEntry[],
  status: HistoryStatusFilter,
): RecitationHistoryEntry[] {
  if (status === "all") return entries;
  if (status === "complete")
    return entries.filter((entry) => !entry.incomplete);
  return entries.filter((entry) => entry.incomplete);
}

export function sortRecitationHistory(
  entries: RecitationHistoryEntry[],
  sort: HistorySort,
): RecitationHistoryEntry[] {
  const copy = [...entries];

  switch (sort) {
    case "accuracy":
      return copy.sort(
        (a, b) =>
          (b.score ?? -1) - (a.score ?? -1) ||
          Date.parse(b.at) - Date.parse(a.at),
      );
    case "length":
      return copy.sort(
        (a, b) =>
          historyEntryLength(b) - historyEntryLength(a) ||
          Date.parse(b.at) - Date.parse(a.at),
      );
    case "date":
    default:
      return copy.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }
}

export function recitationHistoryStats(
  entries: RecitationHistoryEntry[],
): HistoryStats {
  let weighted = 0;
  let attempted = 0;
  let mistakes = 0;
  let fullSurahs = 0;
  const surahs = new Set<number>();

  for (const entry of entries) {
    const entryAttempted = historyAttemptedWords(entry);
    attempted += entryAttempted;
    weighted +=
      entry.breakdown.correct +
      0.5 * entry.breakdown.unclear -
      0.5 * entry.breakdown.extra;
    mistakes +=
      entry.breakdown.wrong + entry.breakdown.missed + entry.breakdown.extra;
    if (entry.mode === "full") fullSurahs += 1;
    surahs.add(entry.surah);
  }

  return {
    sessions: entries.length,
    surahs: surahs.size,
    averageAccuracy:
      attempted > 0
        ? Math.round(Math.max(0, weighted / attempted) * 1000) / 10
        : null,
    attemptedWords: attempted,
    totalMistakes: mistakes,
    fullSurahs,
    ranges: entries.length - fullSurahs,
  };
}

export function createHistoryId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
