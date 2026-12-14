import { notFound } from "next/navigation";
import catalogData from "@/public/data/listenQuran/mp3quran-catalog.json";
import type { Mp3QuranCatalog } from "@/lib/services/listenQuran/mp3quran";
import {
  isSurahAvailableInEdition,
  resolveReciterEdition,
} from "@/lib/services/listenQuran/reciterEdition";
import ReciterSurahClient from "./ReciterSurahClient";

const catalog = catalogData as unknown as Mp3QuranCatalog;

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; surah: string }>;
}) {
  const { id, surah } = await params;
  const surahNumber = Number.parseInt(surah, 10);
  const { edition } = resolveReciterEdition(id);

  if (
    !edition ||
    !Number.isInteger(surahNumber) ||
    surahNumber < 1 ||
    surahNumber > 114 ||
    !isSurahAvailableInEdition(edition, surahNumber)
  ) {
    notFound();
  }

  return (
    <ReciterSurahClient
      id={id}
      surahNumber={surahNumber}
      initialCatalog={catalog}
    />
  );
}
