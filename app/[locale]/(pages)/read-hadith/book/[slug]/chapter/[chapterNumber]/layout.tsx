import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hadithBooks } from "@/constants/hadithData";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { getIndexedHadithChapter } from "@/lib/hadith/chapterIndex";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; chapterNumber: string }>;
}): Promise<Metadata> {
  const { locale, slug, chapterNumber } = await params;
  if (!isLocale(locale)) return {};

  const book = hadithBooks.find((item) => item.slug === slug);
  const chapter = getIndexedHadithChapter(slug, chapterNumber);
  if (!book || !chapter) notFound();
  const name = locale === "ar" ? book.name_ar : book.name_en;
  const chapterName =
    locale === "ar" ? chapter.chapterArabic : chapter.chapterEnglish;

  return createMetadata({
    locale,
    title: translate(locale, "seo.hadithChapter.title", {
      book: name,
      chapter: chapterName,
    }),
    description: translate(locale, "seo.hadithChapter.description", {
      book: name,
      chapter: chapterName,
    }),
    path: `/read-hadith/book/${slug}/chapter/${chapterNumber}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; slug: string; chapterNumber: string }>;
}) {
  const { locale, slug, chapterNumber } = await params;
  if (!isLocale(locale)) return children;

  const book = hadithBooks.find((item) => item.slug === slug);
  const chapter = getIndexedHadithChapter(slug, chapterNumber);
  if (!book || !chapter) notFound();
  const bookName = locale === "ar" ? book.name_ar : book.name_en;
  const chapterName =
    locale === "ar" ? chapter.chapterArabic : chapter.chapterEnglish;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: locale === "ar" ? "الرئيسية" : "Home",
            url: localizedUrl(locale, "/"),
          },
          {
            name: locale === "ar" ? "قراءة الحديث" : "Read Hadith",
            url: localizedUrl(locale, "/read-hadith"),
          },
          {
            name: bookName,
            url: localizedUrl(locale, `/read-hadith/book/${slug}`),
          },
          {
            name: chapterName,
            url: localizedUrl(
              locale,
              `/read-hadith/book/${slug}/chapter/${chapterNumber}`,
            ),
          },
        ]}
      />
      {children}
    </>
  );
}
