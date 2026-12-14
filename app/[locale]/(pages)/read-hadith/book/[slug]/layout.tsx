import type { Metadata } from "next";
import { hadithBooks } from "@/constants/hadithData";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const book = hadithBooks.find((item) => item.slug === slug);
  const name =
    (locale === "ar" ? book?.name_ar : book?.name_en) ??
    (locale === "ar" ? "كتاب حديث" : "Hadith Book");

  return createMetadata({
    locale,
    title: translate(locale, "seo.hadithBook.title", { name }),
    description: translate(locale, "seo.hadithBook.description", { name }),
    path: `/read-hadith/book/${slug}`,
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

  const book = hadithBooks.find((item) => item.slug === slug);
  const name =
    (locale === "ar" ? book?.name_ar : book?.name_en) ??
    (locale === "ar" ? "كتاب حديث" : "Hadith Book");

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
            name,
            url: localizedUrl(locale, `/read-hadith/book/${slug}`),
          },
        ]}
      />
      {children}
    </>
  );
}
