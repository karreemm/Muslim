import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import {
  getAzkarCategorySummary,
  getAzkarParents,
  resolveAzkarCategoryId,
} from "@/lib/services/azkar/GetAzkar";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) return {};

  const category = getAzkarCategorySummary(id, locale);
  if (!category) notFound();
  const name = locale === "ar" ? category.title.ar : category.title.en;

  return createMetadata({
    locale,
    title: translate(locale, "seo.azkarCategory.title", { name }),
    description: translate(locale, "seo.azkarCategory.description", { name }),
    path: `/azkar/category/${category.id}`,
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

  const category = getAzkarCategorySummary(id, locale);
  if (!category) notFound();
  const name = locale === "ar" ? category.title.ar : category.title.en;
  const parent = getAzkarParents(locale).find(
    (item) => item.id === category.parentId,
  );
  const parentName = parent
    ? locale === "ar"
      ? parent.title.ar
      : parent.title.en
    : "";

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
          ...(parent
            ? [
                {
                  name: parentName,
                  url: localizedUrl(locale, `/azkar/parent/${parent.id}`),
                },
              ]
            : []),
          {
            name,
            url: localizedUrl(
              locale,
              `/azkar/category/${resolveAzkarCategoryId(id)}`,
            ),
          },
        ]}
      />
      {children}
    </>
  );
}
