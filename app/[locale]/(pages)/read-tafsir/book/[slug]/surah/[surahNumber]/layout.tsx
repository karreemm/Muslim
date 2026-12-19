import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { surahNames } from "@/constants/quranData";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import { getTafsirBookBySlug, tafsirBookName } from "@/lib/tafsir/books";

function resolveRouteParams(
  locale: string,
  slug: string,
  surahNumber: string,
) {
  const number = Number.parseInt(surahNumber, 10);
  const book = getTafsirBookBySlug(slug);
  const surahMeta =
    Number.isInteger(number) && number >= 1 && number <= 114
      ? surahNames[number - 1]
      : undefined;

  return { book, number, surahMeta };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; surahNumber: string }>;
}): Promise<Metadata> {
  const { locale, slug, surahNumber } = await params;
  if (!isLocale(locale)) return {};

  const { book, number, surahMeta } = resolveRouteParams(
    locale,
    slug,
    surahNumber,
  );
  if (!book || !surahMeta) notFound();

  const surahName = locale === "ar" ? surahMeta.ar : surahMeta.en;
  const bookName = tafsirBookName(book, locale);

  return createMetadata({
    locale,
    title: translate(locale, "seo.tafsirSurah.title", {
      surah: surahName,
      book: bookName,
    }),
    description: translate(locale, "seo.tafsirSurah.description", {
      surah: surahName,
      book: bookName,
    }),
    path: `/read-tafsir/book/${book.slug}/surah/${number}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; slug: string; surahNumber: string }>;
}) {
  const { locale, slug, surahNumber } = await params;
  if (!isLocale(locale)) return children;

  const { book, number, surahMeta } = resolveRouteParams(
    locale,
    slug,
    surahNumber,
  );
  if (!book || !surahMeta) notFound();

  const surahName = locale === "ar" ? surahMeta.ar : surahMeta.en;
  const bookName = tafsirBookName(book, locale);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: locale === "ar" ? "الرئيسية" : "Home",
            url: localizedUrl(locale, "/"),
          },
          {
            name: locale === "ar" ? "التفسير" : "Tafsir",
            url: localizedUrl(locale, "/read-tafsir"),
          },
          {
            name: bookName,
            url: localizedUrl(locale, `/read-tafsir/book/${book.slug}`),
          },
          {
            name: surahName,
            url: localizedUrl(
              locale,
              `/read-tafsir/book/${book.slug}/surah/${number}`,
            ),
          },
        ]}
      />
      {children}
    </>
  );
}
