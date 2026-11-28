import { getSurahVerses } from "@/lib/quranLayout/client";

export default async function GetSurah(id: string) {
  return getSurahVerses(Number(id));
}
