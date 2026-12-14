import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hadithBooks } from "@/constants/hadithData";
import { hasIndexedHadithChapter } from "@/lib/hadith/chapterIndex";
import ChapterClient from "./ChapterClient";

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; chapterNumber: string }>;
}) {
  const { slug, chapterNumber } = await params;
  if (
    !hadithBooks.some((book) => book.slug === slug) ||
    !hasIndexedHadithChapter(slug, chapterNumber)
  ) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ChapterClient />
    </Suspense>
  );
}
