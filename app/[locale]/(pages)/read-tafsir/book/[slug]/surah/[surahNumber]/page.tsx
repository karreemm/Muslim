import { notFound } from "next/navigation";
import { surahNames } from "@/constants/quranData";
import { isLocale } from "@/lib/i18n";
import { getTafsirBookBySlug } from "@/lib/tafsir/books";
import TafsirSurahReader from "./TafsirSurahReader";

// Must be a literal for Next.js segment config; keep in sync with
// TAFSEER_REVALIDATE_SECONDS.
export const revalidate = 31536000;

export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string; surahNumber: string }>;
}) {
  const { locale, slug, surahNumber } = await params;
  if (!isLocale(locale)) notFound();

  const book = getTafsirBookBySlug(slug);
  if (!book) notFound();

  const number = Number.parseInt(surahNumber, 10);
  if (
    !Number.isInteger(number) ||
    number < 1 ||
    number > 114 ||
    !surahNames[number - 1]
  ) {
    notFound();
  }

  return (
    <TafsirSurahReader
      bookSlug={book.slug}
      bookId={book.id}
      bookLanguage={book.language}
      surahNumber={number}
    />
  );
}
