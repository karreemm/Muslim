import { notFound } from "next/navigation";
import { hadithBooks } from "@/constants/hadithData";
import { HADITH_REVALIDATE_SECONDS } from "@/lib/hadith/constants";
import { getIndexedHadithChapter } from "@/lib/hadith/chapterIndex";
import { fetchUpstreamHadith } from "@/lib/hadith/serverApi";
import { isLocale } from "@/lib/i18n";
import type { Hadith, PaginatedResponse } from "@/types/hadith";
import ChapterClient from "./ChapterClient";

// Must be a literal for Next.js segment config; keep in sync with
// HADITH_REVALIDATE_SECONDS.
export const revalidate = 31536000;

export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string; chapterNumber: string }>;
}) {
  const { locale, slug, chapterNumber } = await params;
  if (!isLocale(locale)) notFound();

  const book = hadithBooks.find((item) => item.slug === slug);
  const chapter = getIndexedHadithChapter(slug, chapterNumber);
  if (!book || !chapter) notFound();

  const data = (await fetchUpstreamHadith(
    {
      mode: "hadiths",
      book: slug,
      chapter: chapterNumber,
      paginate: 10,
      page: 1,
    },
    { revalidate: HADITH_REVALIDATE_SECONDS },
  )) as PaginatedResponse<Hadith>;

  if (!data.hadiths || !Array.isArray(data.hadiths.data)) {
    throw new Error("Hadith upstream returned an invalid chapter response");
  }

  return (
    <ChapterClient
      bookSlug={slug}
      chapterNumber={chapterNumber}
      bookNameEn={book.name_en}
      bookNameAr={book.name_ar}
      chapterNameEn={chapter.chapterEnglish}
      chapterNameAr={chapter.chapterArabic}
      initialHadiths={{
        hadiths: data.hadiths.data,
        currentPage: data.hadiths.current_page,
        totalPages: data.hadiths.last_page,
        totalHadiths: data.hadiths.total,
      }}
    />
  );
}
