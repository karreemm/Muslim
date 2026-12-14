import {
  getAyahRangePages,
  getVersesForAyahRange,
} from "@/lib/quranLayout/client";
import type { QuranVerse } from "@/lib/quranLayout/types";
import {
  buildExpectedAyahs,
  type ExpectedAyah,
} from "./quranWords.adapter";

export interface RecitationPassage {
  surah: number;
  fromAyah: number;
  toAyah: number;
  /** Pages containing the passage, unique and sorted. */
  pageNumbers: number[];
  /** Layout verses, including ayah-end markers. */
  verses: QuranVerse[];
  /** Expected words for scoring and the mistake sheet. */
  expectedAyahs: ExpectedAyah[];
  /** Layout word ids in the passage, used to mask out-of-range words. */
  inScopeWordIds: Set<number>;
}

const passagePromises = new Map<string, Promise<RecitationPassage>>();

export function getRecitationPassage(
  surah: number,
  fromAyah: number,
  toAyah: number,
): Promise<RecitationPassage> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    return Promise.reject(new Error(`Invalid surah: ${surah}`));
  }
  if (
    !Number.isInteger(fromAyah) ||
    !Number.isInteger(toAyah) ||
    fromAyah < 1 ||
    toAyah < fromAyah
  ) {
    return Promise.reject(
      new Error(`Invalid ayah range: ${fromAyah}-${toAyah}`),
    );
  }

  const key = `${surah}:${fromAyah}:${toAyah}`;
  const existing = passagePromises.get(key);
  if (existing) return existing;

  const promise = (async () => {
    const [pageNumbers, verses] = await Promise.all([
      getAyahRangePages(surah, fromAyah, toAyah),
      getVersesForAyahRange(surah, fromAyah, toAyah),
    ]);

    const inScopeWordIds = new Set<number>();
    for (const verse of verses) {
      for (const word of verse.words) inScopeWordIds.add(word.id);
    }

    return {
      surah,
      fromAyah,
      toAyah,
      pageNumbers,
      verses,
      expectedAyahs: buildExpectedAyahs(verses),
      inScopeWordIds,
    };
  })().catch((error) => {
    passagePromises.delete(key);
    throw error;
  });

  passagePromises.set(key, promise);
  return promise;
}

export function clearRecitationPassageCache() {
  passagePromises.clear();
}
