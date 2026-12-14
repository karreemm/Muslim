import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hadithBooks } from "@/constants/hadithData";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { hasIndexedHadithChapter } from "@/lib/hadith/chapterIndex";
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
  if (!book || !hasIndexedHadithChapter(slug, chapterNumber)) notFound();
  const name = locale === "ar" ? book.name_ar : book.name_en;

  return createMetadata({
    locale,
    title: translate(locale, "seo.hadithChapter.title", {
      book: name,
      number: chapterNumber,
    }),
    description: translate(locale, "seo.hadithChapter.description", {
      book: name,
      number: chapterNumber,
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
  if (!book || !hasIndexedHadithChapter(slug, chapterNumber)) notFound();
  const bookName = locale === "ar" ? book.name_ar : book.name_en;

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
            name:
              locale === "ar"
                ? `الباب ${chapterNumber}`
                : `Chapter ${chapterNumber}`,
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
