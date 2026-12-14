import { notFound } from "next/navigation";
import { Suspense } from "react";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import { resolveReciterEdition } from "@/lib/services/listenQuran/reciterEdition";
import ReciterClient from "./ReciterClient";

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

  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ReciterClient />
    </Suspense>
  );
}
