import quranIndex from "@/data/searchQuran/quran-index.json";
import { surahNames } from "@/constants/quranData";
import {
  TAFSEER_AYAHS_PER_PAGE,
  TAFSEER_REVALIDATE_SECONDS,
} from "@/lib/tafsir/constants";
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

async function fetchTafsirAyah(
  bookId: number,
  surahNumber: number,
  ayahNumber: number,
): Promise<AyahTafseer> {
  const url = `http://api.quran-tafseer.com/tafseer/${bookId}/${surahNumber}/${ayahNumber}`;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        next: { revalidate: TAFSEER_REVALIDATE_SECONDS },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        lastError = new Error(
          `Tafsir source returned HTTP ${response.status} for ${bookId}/${surahNumber}/${ayahNumber}`,
        );
        if (response.status < 500) break;
        continue;
      }

      const data = (await response.json()) as Partial<AyahTafseer> | null;
      if (
        !data ||
        typeof data !== "object" ||
        typeof data.text !== "string" ||
        data.text.trim().length === 0
      ) {
        lastError = new Error(
          `Tafsir source returned empty text for ${bookId}/${surahNumber}/${ayahNumber}`,
        );
        continue;
      }

      return data as AyahTafseer;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Failed to fetch tafsir");
    }
  }

  throw lastError ?? new Error("Failed to fetch tafsir");
}

/**
 * Loads only the first reader page (ayahs 1..10, or all ayahs of a short
 * surah) from the existing Quran index and the upstream tafsir source.
 * Throws when any ayah's tafsir cannot be loaded so ISR never caches an empty
 * page.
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
    ayahNumbers.map((ayahNumber) => fetchTafsirAyah(bookId, surahNumber, ayahNumber)),
  );
  const tafsir: Record<number, AyahTafseer> = {};
  ayahNumbers.forEach((ayahNumber, index) => {
    tafsir[ayahNumber] = list[index];
  });

  return { ayahNumbers, verses, tafsir };
}
