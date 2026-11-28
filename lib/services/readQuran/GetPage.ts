import { getPageVerses } from "@/lib/quranLayout/client";

export default async function GetPage(pageNumber: string) {
  return getPageVerses(Number(pageNumber));
}
