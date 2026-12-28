export const WORD_AUDIO_CDN_BASE = "https://audio.qurancdn.com/wbw/";

/**
 * Quran.com's word list has three words in 37:130 while our layout adapter
 * splits the phrase "إِلْ يَاسِينَ" into two engine words. Both map to the
 * same Quran.com clip.
 */
const WORD_AUDIO_POSITION_OVERRIDES: Readonly<Record<string, number>> = {
  "37:130:3": 3,
  "37:130:4": 3,
};

function pad3(value: number) {
  return String(value).padStart(3, "0");
}

export function wordAudioUrl(
  surah: number,
  ayah: number,
  word: number,
): string {
  const position = WORD_AUDIO_POSITION_OVERRIDES[`${surah}:${ayah}:${word}`] ?? word;
  return `${WORD_AUDIO_CDN_BASE}${pad3(surah)}_${pad3(ayah)}_${pad3(position)}.mp3`;
}

export function wordAudioUrlForKey(key: string): string | null {
  const parts = key.split(":");
  if (parts.length !== 3) return null;
  const [surah, ayah, word] = parts.map(Number);
  if (
    !Number.isInteger(surah) ||
    !Number.isInteger(ayah) ||
    !Number.isInteger(word) ||
    surah < 1 ||
    surah > 114 ||
    ayah < 1 ||
    word < 1
  ) {
    return null;
  }
  return wordAudioUrl(surah, ayah, word);
}
