export type WirdUnit = "page" | "juz" | "hizb" | "rub";

export interface AyahPosition {
  /** Page containing the exact ayah. */
  page: number;
  surahNumber: number;
  ayahNumber: number;
}

export type KhatmaAnchor = AyahPosition;

export interface WirdDayRecord {
  dateKey: string;
  start: AyahPosition;
  end: AyahPosition;
  completed: boolean;
  /** Furthest ayah reached in this day's wird. */
  latest?: AyahPosition;
}

export interface KhatmaWird {
  enabled: boolean;
  unit: WirdUnit;
  amount: number;
  /** Local date key when daily wirds were first enabled. */
  startDate: string;
  /** Daily records keyed by local date key (DD-MM-YYYY). */
  days: Record<string, WirdDayRecord>;
}

export interface Khatma {
  id: string;
  ordinal: number;
  nameAr: string;
  nameEn: string;
  /** Furthest resume page. In 2-page mode this is the row start. */
  page: number;
  /** Exact last read/saved ayah. */
  anchor?: KhatmaAnchor;
  /** Monotonic completion percentage (line based). */
  percent: number;
  /** Optional daily wird settings and history. */
  wird?: KhatmaWird;
  createdAt: number;
  updatedAt: number;
}

export type KhatmaPagesPerView = 1 | 2;
