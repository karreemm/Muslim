import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import {
  getTafsirBookBySlug,
  tafsirBookAuthor,
  tafsirBookDescription,
  tafsirBookName,
} from "@/lib/tafsir/books";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const book = getTafsirBookBySlug(slug);
  if (!book) notFound();

  const name = tafsirBookName(book, locale);
  const author = tafsirBookAuthor(book, locale);
  const description = tafsirBookDescription(book, locale);

  return createMetadata({
    locale,
    title: translate(locale, "seo.tafsirBook.title", { name }),
    description: translate(locale, "seo.tafsirBook.description", {
      name,
      author,
    }),
    path: `/read-tafsir/book/${book.slug}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return children;

  const book = getTafsirBookBySlug(slug);
  if (!book) notFound();
  const name = tafsirBookName(book, locale);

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
            name,
            url: localizedUrl(locale, `/read-tafsir/book/${book.slug}`),
          },
        ]}
      />
      {children}
    </>
  );
}
