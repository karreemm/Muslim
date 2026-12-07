export interface KhatmaAnchor {
  /** Page containing the exact ayah. */
  page: number;
  surahNumber: number;
  ayahNumber: number;
}

export interface Khatma {
  id: string;
  ordinal: number;
  nameAr: string;
  nameEn: string;
  /** Furthest resume page. In 2-page mode this is the row start. */
  page: number;
  /** Optional exact ayah within the furthest page/row. */
  anchor?: KhatmaAnchor;
  /** Monotonic completion percentage (line based). */
  percent: number;
  createdAt: number;
  updatedAt: number;
}

export type KhatmaPagesPerView = 1 | 2;
