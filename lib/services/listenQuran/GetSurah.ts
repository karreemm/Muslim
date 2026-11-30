import { surahNames } from "@/constants/quranData";
import { getReciter } from "@/constants/recitersData";
import { fetchBlob } from "@/lib/http";
import { logger } from "@/lib/logger";

export interface Ayah {
  number: number;
  audio: string;
  text?: string;
}

export interface Surah {
  number: number;
  name?: string;
  englishName: string;
  arabicName?: string;
  reciterId?: string | number;
  ayahs: Ayah[];
}

export const EVERYAYAH_AUDIO_BASE = "https://www.everyayah.com/data";

export function everyayahAyahFileName(surah: number, ayah: number) {
  return `${String(surah).padStart(3, "0")}${String(ayah).padStart(3, "0")}.mp3`;
}

export function buildEveryayahAyahUrl(
  folder: string,
  surah: number,
  ayah: number,
) {
  return `${EVERYAYAH_AUDIO_BASE}/${folder}/${everyayahAyahFileName(surah, ayah)}`;
}

export const fetchSurahByNumber = async (
  surahNumber: number,
  reciterId: string,
): Promise<Surah | null> => {
  const surahMeta = surahNames[surahNumber - 1];
  const reciter = getReciter(reciterId);

  if (!surahMeta || !reciter) return null;

  return {
    number: surahNumber,
    englishName: surahMeta.en,
    arabicName: surahMeta.ar,
    reciterId,
    ayahs: Array.from({ length: surahMeta.ayahs }, (_, index) => ({
      number: index + 1,
      audio: buildEveryayahAyahUrl(reciter.folder, surahNumber, index + 1),
    })),
  };
};

export const fetchAyahAudio = async (
  surahNumber: number,
  ayahNumber: number,
  reciterId: string,
): Promise<Blob | null> => {
  try {
    return await fetchBlob(
      `/api/proxy?surahNumber=${surahNumber}&ayahNumber=${ayahNumber}&reciterId=${reciterId}`,
    );
  } catch (error) {
    logger.error(`Error fetching audio for ayah ${ayahNumber}:`, error);
    return null;
  }
};
