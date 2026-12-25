import { notFound } from "next/navigation";
import Link from "next/link";
import { hadithBooks } from "@/constants/hadithData";
import { getIndexedHadithChapters } from "@/lib/hadith/chapterIndex";
import { isLocale } from "@/lib/i18n";
import type { HadithChapter } from "@/types/hadith";
import BookClient from "./BookClient";

// Must be a literal for Next.js segment config; keep in sync with
// HADITH_REVALIDATE_SECONDS.
export const revalidate = 31536000;

export function generateStaticParams() {
  return hadithBooks.map((book) => ({ slug: book.slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const book = hadithBooks.find((item) => item.slug === slug);
  if (!book) notFound();

  const initialChapters: HadithChapter[] = getIndexedHadithChapters(slug).map(
    (chapter, index) => ({
      id: index + 1,
      chapterNumber: chapter.chapterNumber,
      chapterEnglish: chapter.chapterEnglish,
      chapterArabic: chapter.chapterArabic,
      chapterUrdu: "",
      bookSlug: slug,
    }),
  );

  return (
    <>
      <BookClient
        bookSlug={slug}
        bookNameEn={book.name_en}
        bookNameAr={book.name_ar}
        initialChapters={initialChapters}
      />
      {/* Complete chapter index in server HTML so paginated chapters stay crawlable. */}
      <nav hidden aria-hidden="true" data-chapter-index="">
        {initialChapters.map((chapter) => (
          <Link
            key={chapter.chapterNumber}
            href={`/${locale}/read-hadith/book/${slug}/chapter/${chapter.chapterNumber}`}
            prefetch={false}
          >
            {locale === "ar" ? chapter.chapterArabic : chapter.chapterEnglish}
          </Link>
        ))}
      </nav>
    </>
  );
}
