import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { getReciterByMp3QuranId, getReciterName } from "@/lib/reciters/registry";
import {
  getReciterEditionLabel,
  resolveReciterEdition,
} from "@/lib/services/listenQuran/reciterEdition";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) return {};

  const { editionId, edition } = resolveReciterEdition(id);
  if (!edition) notFound();

  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const name =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition.nameAr : edition.nameEn);
  const editionLabel = getReciterEditionLabel(edition, locale);
  const canonicalPath = `/listen-quran/reciter/${editionId}`;

  return createMetadata({
    locale,
    title: translate(locale, "seo.reciter.title", {
      name,
      edition: editionLabel,
    }),
    description: translate(locale, "seo.reciter.description", {
      name,
      edition: editionLabel,
    }),
    path: canonicalPath,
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

  const { editionId, edition } = resolveReciterEdition(id);
  if (!edition) notFound();

  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const name =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition.nameAr : edition.nameEn);

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: locale === "ar" ? "الرئيسية" : "Home",
            url: localizedUrl(locale, "/"),
          },
          {
            name: locale === "ar" ? "الاستماع إلى القرآن" : "Listen to Quran",
            url: localizedUrl(locale, "/listen-quran"),
          },
          {
            name,
            url: localizedUrl(locale, `/listen-quran/reciter/${editionId}`),
          },
        ]}
      />
      {children}
    </>
  );
}
