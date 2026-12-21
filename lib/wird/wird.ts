import type {
  AyahPosition,
  Khatma,
  KhatmaWird,
  WirdDayRecord,
  WirdUnit,
} from "@/types/khatma";
import {
  WIRD_HIZB_BOUNDARIES,
  WIRD_JUZ_BOUNDARIES,
  WIRD_PAGE_BOUNDARIES,
  WIRD_RUB_BOUNDARIES,
  WIRD_SURAH_AYAH_COUNTS,
  type WirdBoundaryTuple,
} from "./wirdBoundaries.generated";

export const WIRD_UNITS: readonly WirdUnit[] = [
  "rub",
  "juz",
  "hizb",
  "page",
];

export const WIRD_UNIT_LIMITS: Record<WirdUnit, number> = {
  page: 604,
  juz: 30,
  hizb: 60,
  rub: 240,
};

export const QURAN_TOTAL_AYAHS = 6236;

interface BoundaryRange {
  start: AyahPosition;
  end: AyahPosition;
  startOrdinal: number;
  endOrdinal: number;
}

interface WirdTarget {
  start: AyahPosition;
  end: AyahPosition;
}

export interface WirdDayStatus {
  dateKey: string;
  unit: WirdUnit;
  amount: number;
  start: AyahPosition;
  end: AyahPosition;
  completed: boolean;
  latest?: AyahPosition;
  progressPercent: number;
  hasRecord: boolean;
}

export interface AggregatedActivityDay {
  dateKey: string;
  percent: number;
  completed: boolean;
  count: number;
}

const SURAH_OFFSETS: number[] = [];
{
  let offset = 0;
  for (const count of WIRD_SURAH_AYAH_COUNTS) {
    SURAH_OFFSETS.push(offset);
    offset += count;
  }
}

function positionFromTuple(
  surah: number,
  ayah: number,
  page: number,
): AyahPosition {
  return { surahNumber: surah, ayahNumber: ayah, page };
}

function toBoundaryRanges(
  tuples: readonly WirdBoundaryTuple[],
): BoundaryRange[] {
  return tuples.map(([ss, sa, sp, es, ea, ep]) => {
    const start = positionFromTuple(ss, sa, sp);
    const end = positionFromTuple(es, ea, ep);
    return {
      start,
      end,
      startOrdinal: ayahOrdinal(start),
      endOrdinal: ayahOrdinal(end),
    };
  });
}

const PAGE_RANGES = toBoundaryRanges(WIRD_PAGE_BOUNDARIES);
const JUZ_RANGES = toBoundaryRanges(WIRD_JUZ_BOUNDARIES);
const HIZB_RANGES = toBoundaryRanges(WIRD_HIZB_BOUNDARIES);
const RUB_RANGES = toBoundaryRanges(WIRD_RUB_BOUNDARIES);

export function isWirdUnit(value: string): value is WirdUnit {
  return (WIRD_UNITS as readonly string[]).includes(value);
}

export function getWirdUnitLimit(unit: WirdUnit): number {
  return WIRD_UNIT_LIMITS[unit];
}

export function isValidWirdAmount(unit: WirdUnit, amount: number): boolean {
  return (
    Number.isInteger(amount) &&
    amount >= 1 &&
    amount <= WIRD_UNIT_LIMITS[unit]
  );
}

export function getSurahAyahCount(surahNumber: number): number {
  return WIRD_SURAH_AYAH_COUNTS[surahNumber - 1] ?? 0;
}

export function isValidAyahPosition(position: AyahPosition): boolean {
  return (
    Number.isInteger(position.surahNumber) &&
    position.surahNumber >= 1 &&
    position.surahNumber <= 114 &&
    Number.isInteger(position.ayahNumber) &&
    position.ayahNumber >= 1 &&
    position.ayahNumber <= getSurahAyahCount(position.surahNumber) &&
    Number.isInteger(position.page) &&
    position.page >= 1 &&
    position.page <= WIRD_UNIT_LIMITS.page
  );
}

export function ayahOrdinal(position: AyahPosition): number {
  const { surahNumber, ayahNumber } = position;
  if (
    !Number.isInteger(surahNumber) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    !Number.isInteger(ayahNumber) ||
    ayahNumber < 1 ||
    ayahNumber > getSurahAyahCount(surahNumber)
  ) {
    return -1;
  }
  return SURAH_OFFSETS[surahNumber - 1] + ayahNumber - 1;
}

export function compareAyahPositions(
  a: AyahPosition,
  b: AyahPosition,
): number {
  return ayahOrdinal(a) - ayahOrdinal(b);
}

export function isSameAyahPosition(
  a: AyahPosition | null | undefined,
  b: AyahPosition | null | undefined,
): boolean {
  if (!a || !b) return a === b;
  return (
    a.surahNumber === b.surahNumber &&
    a.ayahNumber === b.ayahNumber &&
    a.page === b.page
  );
}

export function getPageForAyah(surahNumber: number, ayahNumber: number): number {
  const ordinal = ayahOrdinal({ surahNumber, ayahNumber, page: 1 });
  if (ordinal < 0) return 1;

  let low = 0;
  let high = PAGE_RANGES.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const range = PAGE_RANGES[mid];
    if (ordinal < range.startOrdinal) {
      high = mid - 1;
    } else if (ordinal > range.endOrdinal) {
      low = mid + 1;
    } else {
      return mid + 1;
    }
  }
  return 1;
}

export function createAyahPosition(
  surahNumber: number,
  ayahNumber: number,
): AyahPosition {
  return {
    surahNumber,
    ayahNumber,
    page: getPageForAyah(surahNumber, ayahNumber),
  };
}

export const FIRST_QURAN_AYAH: AyahPosition = createAyahPosition(1, 1);
export const LAST_QURAN_AYAH: AyahPosition = createAyahPosition(114, 6);

export function getPageStartPosition(page: number): AyahPosition {
  const safePage = Math.min(
    WIRD_UNIT_LIMITS.page,
    Math.max(1, Math.trunc(page) || 1),
  );
  return PAGE_RANGES[safePage - 1].start;
}

export function normalizeAyahPosition(
  position: AyahPosition | null | undefined,
): AyahPosition | null {
  if (!position) return null;
  if (!isValidAyahPosition(position)) return null;
  return position;
}

function rangesForUnit(unit: WirdUnit): BoundaryRange[] {
  if (unit === "page") return PAGE_RANGES;
  if (unit === "juz") return JUZ_RANGES;
  if (unit === "hizb") return HIZB_RANGES;
  return RUB_RANGES;
}

export function getWirdTarget(
  start: AyahPosition,
  unit: WirdUnit,
  amount: number,
): WirdTarget | null {
  if (!isValidWirdAmount(unit, amount) || !isValidAyahPosition(start)) {
    return null;
  }

  const startOrdinal = ayahOrdinal(start);
  const ranges = rangesForUnit(unit);
  const startIndex =
    unit === "page"
      ? getPageForAyah(start.surahNumber, start.ayahNumber) - 1
      : ranges.findIndex(
          (range) =>
            startOrdinal >= range.startOrdinal &&
            startOrdinal <= range.endOrdinal,
        );

  if (startIndex < 0 || startIndex >= ranges.length) return null;

  const targetIndex = Math.min(ranges.length - 1, startIndex + amount - 1);
  return {
    start: createAyahPosition(start.surahNumber, start.ayahNumber),
    end: ranges[targetIndex].end,
  };
}

export function estimateKhatmaDays(
  unit: WirdUnit,
  amount: number,
): number | null {
  if (!isValidWirdAmount(unit, amount)) return null;
  return Math.ceil(WIRD_UNIT_LIMITS[unit] / amount);
}

export interface EstimateParts {
  totalDays: number;
  years: number;
  months: number;
  days: number;
}

export function getEstimateParts(totalDays: number): EstimateParts {
  const days = Math.max(1, Math.round(totalDays));
  if (days < 30) {
    return { totalDays: days, years: 0, months: 0, days };
  }
  if (days < 365) {
    return {
      totalDays: days,
      years: 0,
      months: Math.floor(days / 30),
      days: days % 30,
    };
  }
  const years = Math.floor(days / 365);
  const remaining = days % 365;
  return {
    totalDays: days,
    years,
    months: Math.floor(remaining / 30),
    days: remaining % 30,
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  return `${String(date.getDate()).padStart(2, "0")}-${String(
    date.getMonth() + 1,
  ).padStart(2, "0")}-${date.getFullYear()}`;
}

export function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateKey);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  const next = new Date(date.getTime() + days * 86_400_000);
  return `${String(next.getUTCDate()).padStart(2, "0")}-${String(
    next.getUTCMonth() + 1,
  ).padStart(2, "0")}-${next.getUTCFullYear()}`;
}

export function diffDateKeys(later: string, earlier: string): number {
  const a = parseDateKey(later);
  const b = parseDateKey(earlier);
  if (!a || !b) return 0;
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

export function calculateWirdProgress(day: WirdDayRecord): number {
  if (day.completed) return 100;
  if (!day.latest) return 0;
  const start = ayahOrdinal(day.start);
  const end = ayahOrdinal(day.end);
  const latest = ayahOrdinal(day.latest);
  if (start < 0 || end < start || latest < 0) return 0;
  if (latest <= start) return 0;
  const total = end - start + 1;
  const read = Math.min(total - 1, latest - start);
  return Math.max(0, Math.min(99, Math.round((read / total) * 100)));
}

export function buildWirdDayRecord(
  khatma: Khatma,
  dateKey: string,
): WirdDayRecord | null {
  const wird = khatma.wird;
  if (!wird?.enabled || !isValidWirdAmount(wird.unit, wird.amount)) {
    return null;
  }
  const start =
    normalizeAyahPosition(khatma.anchor) ?? FIRST_QURAN_AYAH;
  const target = getWirdTarget(start, wird.unit, wird.amount);
  if (!target) return null;
  return {
    dateKey,
    start: target.start,
    end: target.end,
    completed: false,
    latest: target.start,
  };
}

export function getWirdDayStatus(
  khatma: Khatma,
  dateKey: string,
): WirdDayStatus | null {
  const wird = khatma.wird;
  if (!wird?.enabled || !isValidWirdAmount(wird.unit, wird.amount)) {
    return null;
  }

  const existing = wird.days?.[dateKey];
  if (existing) {
    return {
      dateKey,
      unit: wird.unit,
      amount: wird.amount,
      start: existing.start,
      end: existing.end,
      completed: existing.completed,
      latest: existing.latest,
      progressPercent: calculateWirdProgress(existing),
      hasRecord: true,
    };
  }

  const preview = buildWirdDayRecord(khatma, dateKey);
  if (!preview) return null;
  return {
    dateKey,
    unit: wird.unit,
    amount: wird.amount,
    start: preview.start,
    end: preview.end,
    completed: false,
    latest: preview.latest,
    progressPercent: 0,
    hasRecord: false,
  };
}

export function getWirdResumePosition(
  khatma: Khatma,
  day: WirdDayStatus | null,
): AyahPosition | null {
  if (day && !day.completed) {
    return normalizeAyahPosition(day.latest) ?? day.start;
  }
  return normalizeAyahPosition(khatma.anchor);
}

export function getAggregatedWirdActivity(
  khatmas: readonly Khatma[],
): Map<string, AggregatedActivityDay> {
  const totals = new Map<
    string,
    { sum: number; count: number; completedCount: number }
  >();

  for (const khatma of khatmas) {
    const days = khatma.wird?.days;
    if (!days) continue;
    for (const [dateKey, day] of Object.entries(days)) {
      const percent = day.completed ? 100 : calculateWirdProgress(day);
      if (!day.completed && percent <= 0) continue;
      const current = totals.get(dateKey) ?? {
        sum: 0,
        count: 0,
        completedCount: 0,
      };
      current.sum += percent;
      current.count += 1;
      if (day.completed) current.completedCount += 1;
      totals.set(dateKey, current);
    }
  }

  const result = new Map<string, AggregatedActivityDay>();
  for (const [dateKey, total] of totals) {
    result.set(dateKey, {
      dateKey,
      percent: Math.round(total.sum / total.count),
      completed: total.completedCount === total.count,
      count: total.count,
    });
  }
  return result;
}

export function getFirstWirdStartDate(
  khatmas: readonly Khatma[],
): string | null {
  let earliest: string | null = null;
  for (const khatma of khatmas) {
    const startDate = khatma.wird?.startDate;
    if (!startDate || !parseDateKey(startDate)) continue;
    if (!earliest || diffDateKeys(startDate, earliest) < 0) {
      earliest = startDate;
    }
  }
  return earliest;
}

export function createKhatmaWird(
  unit: WirdUnit,
  amount: number,
  startDate: string,
): KhatmaWird {
  return {
    enabled: true,
    unit,
    amount,
    startDate,
    days: {},
  };
}
