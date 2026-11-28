import { getJuzVerses } from "@/lib/quranLayout/client";

export default async function GetJuz(id: string) {
  return getJuzVerses(Number(id));
}
