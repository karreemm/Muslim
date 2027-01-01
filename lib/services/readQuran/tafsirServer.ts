import quranIndex from "@/data/searchQuran/quran-index.json";
import { surahNames } from "@/constants/quranData";
import { TAFSEER_AYAHS_PER_PAGE } from "@/lib/tafsir/constants";
import { getTafsirAyah } from "@/lib/tafsir/upstream";
import type { QuranVerse } from "@/lib/quranLayout/types";
import type { AyahTafseer } from "@/lib/services/readQuran/GetTafseer";

interface QuranIndexEntry {
  key: string;
  uthmani: string;
  number: number;
  surah: number;
  ayah: number;
  page: number;
}

const entries = quranIndex as QuranIndexEntry[];

export interface TafsirFirstPage {
  ayahNumbers: number[];
  verses: QuranVerse[];
  tafsir: Record<number, AyahTafseer>;
}

/**
 * Loads only the first reader page (ayahs 1..10, or all ayahs of a short
 * surah) from the existing Quran index and the upstream tafsir source.
 * Throws when the source fails or returns malformed data so ISR never caches a
 * broken page. An individual ayah may legitimately have empty commentary; it
 * renders the reader's empty state instead of failing the whole page.
 */
export async function getTafsirFirstPage(
  bookId: number,
  surahNumber: number,
): Promise<TafsirFirstPage> {
  const surahMeta = surahNames[surahNumber - 1];
  if (!surahMeta) {
    throw new Error(`Unknown surah ${surahNumber}`);
  }

  const ayahCount = Math.min(TAFSEER_AYAHS_PER_PAGE, surahMeta.ayahs);
  const ayahNumbers = Array.from({ length: ayahCount }, (_, index) => index + 1);
  const sourceEntries = entries
    .filter(
      (entry) =>
        entry.surah === surahNumber && entry.ayah >= 1 && entry.ayah <= ayahCount,
    )
    .sort((a, b) => a.ayah - b.ayah);

  if (sourceEntries.length !== ayahCount) {
    throw new Error(`Quran source is missing ayahs for surah ${surahNumber}`);
  }

  const verses: QuranVerse[] = sourceEntries.map((entry) => ({
    id: entry.number,
    verse_key: entry.key,
    words: [
      {
        id: entry.number,
        verse_key: entry.key,
        position: 1,
        logical_word_key: `${entry.key}:1`,
        code_v2: "",
        text_uthmani: entry.uthmani,
        char_type_name: "word",
        line_number: 0,
        page_number: entry.page,
      },
    ],
  }));

  const list = await Promise.all(
    ayahNumbers.map((ayahNumber) => getTafsirAyah(bookId, surahNumber, ayahNumber)),
  );
  const tafsir: Record<number, AyahTafseer> = {};
  ayahNumbers.forEach((ayahNumber, index) => {
    tafsir[ayahNumber] = list[index];
  });

  return { ayahNumbers, verses, tafsir };
}
