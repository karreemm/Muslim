import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import { getAzkarParents } from "@/lib/services/azkar/GetAzkar";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; parentId: string }>;
}): Promise<Metadata> {
  const { locale, parentId } = await params;
  if (!isLocale(locale)) return {};

  const parent = getAzkarParents(locale).find((item) => item.id === parentId);
  if (!parent) notFound();
  const name = locale === "ar" ? parent.title.ar : parent.title.en;

  return createMetadata({
    locale,
    title: translate(locale, "seo.azkarParent.title", { name }),
    description: translate(locale, "seo.azkarParent.description", { name }),
    path: `/azkar/parent/${parentId}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; parentId: string }>;
}) {
  const { locale, parentId } = await params;
  if (!isLocale(locale)) return children;

  const parent = getAzkarParents(locale).find((item) => item.id === parentId);
  if (!parent) notFound();
  const name = locale === "ar" ? parent.title.ar : parent.title.en;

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
            url: localizedUrl(locale, `/azkar/parent/${parentId}`),
          },
        ]}
      />
      {children}
    </>
  );
}
