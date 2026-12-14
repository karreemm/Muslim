import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  isSurahAvailableInEdition,
  resolveReciterEdition,
} from "@/lib/services/listenQuran/reciterEdition";
import ReciterSurahClient from "./ReciterSurahClient";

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
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ReciterSurahClient />
    </Suspense>
  );
}
