import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import InfoPage, { type InfoContent } from "@/components/info/InfoPage";
import { getNamespace, isLocale, translate } from "@/lib/i18n";
import { createMetadata, localizedUrl } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return createMetadata({
    locale,
    title: translate(locale, "seo.sources.title"),
    description: translate(locale, "seo.sources.description"),
    path: "/sources",
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const content = getNamespace(locale, "sources") as unknown as InfoContent;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: translate(locale, "navbar.home"),
            url: localizedUrl(locale, "/"),
          },
          {
            name: content.title,
            url: localizedUrl(locale, "/sources"),
          },
        ]}
      />
      <InfoPage content={content} />
    </>
  );
}
