import { Suspense } from "react";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import ReciterClient from "./ReciterClient";

export function generateStaticParams() {
  return mp3quranIndex.editions.map((edition) => ({ id: edition.id }));
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ReciterClient />
    </Suspense>
  );
}
