import type { Metadata } from "next";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { LEGACY_RECITER_MAP } from "@/lib/services/listenQuran/mp3quran";
import { getReciterByMp3QuranId, getReciterName } from "@/lib/reciters/registry";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) return {};

  const editionId = LEGACY_RECITER_MAP[id] ?? id;
  const edition = mp3quranIndex.editions.find((item) => item.id === editionId);
  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const name =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition?.nameAr : edition?.nameEn) ??
    (locale === "ar" ? "قارئ القرآن" : "Quran Reciter");
  const canonicalPath = `/listen-quran/reciter/${editionId}`;

  return createMetadata({
    locale,
    title: translate(locale, "seo.reciter.title", { name }),
    description: translate(locale, "seo.reciter.description", { name }),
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

  const editionId = LEGACY_RECITER_MAP[id] ?? id;
  const edition = mp3quranIndex.editions.find((item) => item.id === editionId);
  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const name =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition?.nameAr : edition?.nameEn) ??
    (locale === "ar" ? "قارئ القرآن" : "Quran Reciter");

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
