import { notFound, redirect } from "next/navigation";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import { isLocale } from "@/lib/i18n";
import {
  getOtherReciterEditionChoices,
  resolveReciterEdition,
  toReciterEditionView,
} from "@/lib/services/listenQuran/reciterEdition";
import ReciterClient from "./ReciterClient";

export function generateStaticParams() {
  return mp3quranIndex.editions.map((edition) => ({ id: edition.id }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const { editionId, edition } = resolveReciterEdition(id);
  if (!edition) notFound();

  if (isLocale(locale) && editionId !== id) {
    redirect(`/${locale}/listen-quran/reciter/${editionId}`);
  }

  return (
    <ReciterClient
      edition={toReciterEditionView(edition)}
      otherEditions={getOtherReciterEditionChoices(edition)}
    />
  );
}
