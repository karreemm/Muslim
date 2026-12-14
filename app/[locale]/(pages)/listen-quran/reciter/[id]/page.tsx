import { notFound } from "next/navigation";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import catalogData from "@/public/data/listenQuran/mp3quran-catalog.json";
import type { Mp3QuranCatalog } from "@/lib/services/listenQuran/mp3quran";
import { resolveReciterEdition } from "@/lib/services/listenQuran/reciterEdition";
import ReciterClient from "./ReciterClient";

const catalog = catalogData as unknown as Mp3QuranCatalog;

export function generateStaticParams() {
  return mp3quranIndex.editions.map((edition) => ({ id: edition.id }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { edition } = resolveReciterEdition(id);
  if (!edition) notFound();

  return <ReciterClient id={id} initialCatalog={catalog} />;
}
