import type { Metadata } from "next";
import { AzkarCategories } from "@/constants/azkarData";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) return {};

  const category = AzkarCategories.find((item) => item.id === id);
  const name =
    (locale === "ar" ? category?.ar : category?.en) ??
    (locale === "ar" ? "الأذكار" : "Azkar");

  return createMetadata({
    locale,
    title: translate(locale, "seo.azkarCategory.title", { name }),
    description: translate(locale, "seo.azkarCategory.description", { name }),
    path: `/azkar/category/${id}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) return children;

  const category = AzkarCategories.find((item) => item.id === id);
  const name =
    (locale === "ar" ? category?.ar : category?.en) ??
    (locale === "ar" ? "الأذكار" : "Azkar");

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: locale === "ar" ? "الرئيسية" : "Home",
            url: localizedUrl(locale, "/"),
          },
          {
            name: locale === "ar" ? "الأذكار" : "Azkar",
            url: localizedUrl(locale, "/azkar"),
          },
          {
            name,
            url: localizedUrl(locale, `/azkar/category/${id}`),
          },
        ]}
      />
      {children}
    </>
  );
}
