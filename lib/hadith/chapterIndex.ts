import chaptersData from "@/data/hadith/chapters.json";
import { hadithBooks } from "@/constants/hadithData";

export interface HadithChapterIndexEntry {
  chapterNumber: string;
  chapterEnglish: string;
  chapterArabic: string;
}

interface HadithChaptersFile {
  source: string;
  generatedAt: string;
  books: Record<string, HadithChapterIndexEntry[]>;
}

const index = chaptersData as HadithChaptersFile;

for (const book of hadithBooks) {
  const chapters = index.books[book.slug];
  if (!Array.isArray(chapters) || chapters.length === 0) {
    throw new Error(
      `Missing hadith chapter index for ${book.slug}. Regenerate data/hadith/chapters.json.`,
    );
  }
}

export function getIndexedHadithChapters(
  bookSlug: string,
): HadithChapterIndexEntry[] {
  return index.books[bookSlug] ?? [];
}

export function getIndexedHadithChapter(
  bookSlug: string,
  chapterNumber: string,
): HadithChapterIndexEntry | undefined {
  return getIndexedHadithChapters(bookSlug).find(
    (chapter) => chapter.chapterNumber === String(chapterNumber),
  );
}

export function hasIndexedHadithChapter(
  bookSlug: string,
  chapterNumber: string,
): boolean {
  return getIndexedHadithChapter(bookSlug, chapterNumber) !== undefined;
}
