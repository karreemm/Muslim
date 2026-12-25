import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { surahNames } from "@/constants/quranData";
import { BreadcrumbJsonLd, SurahAudioJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import {
  getReciterEditionLabel,
  isSurahAvailableInEdition,
  resolveReciterEdition,
} from "@/lib/services/listenQuran/reciterEdition";
import { getReciterByMp3QuranId, getReciterName } from "@/lib/reciters/registry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string; surah: string }>;
}): Promise<Metadata> {
  const { locale, id, surah } = await params;
  if (!isLocale(locale)) return {};

  const surahNumber = Number.parseInt(surah, 10);
  const surahMeta = surahNames[surahNumber - 1];
  const { editionId, edition } = resolveReciterEdition(id);
  if (
    !edition ||
    !surahMeta ||
    !Number.isInteger(surahNumber) ||
    !isSurahAvailableInEdition(edition, surahNumber)
  ) {
    notFound();
  }

  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const reciterName =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition.nameAr : edition.nameEn);
  const surahName = locale === "ar" ? surahMeta.ar : surahMeta.en;
  const editionLabel = getReciterEditionLabel(edition, locale);
  const rewaya = locale === "ar" ? edition.rewayaAr : edition.rewayaEn;

  return createMetadata({
    locale,
    title: translate(locale, "seo.reciterSurah.title", {
      surah: surahName,
      reciter: reciterName,
      edition: editionLabel,
    }),
    description: translate(locale, "seo.reciterSurah.description", {
      surah: surahName,
      reciter: reciterName,
      rewaya,
      edition: editionLabel,
    }),
    path: `/listen-quran/reciter/${editionId}/${surahNumber}`,
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; id: string; surah: string }>;
}) {
  const { locale, id, surah } = await params;
  const surahNumber = Number.parseInt(surah, 10);
  const surahMeta = surahNames[surahNumber - 1];
  const { editionId, edition } = resolveReciterEdition(id);

  if (
    !isLocale(locale) ||
    !edition ||
    !surahMeta ||
    !Number.isInteger(surahNumber) ||
    !isSurahAvailableInEdition(edition, surahNumber)
  ) {
    if (isLocale(locale)) notFound();
    return children;
  }

  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const reciterName =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition.nameAr : edition.nameEn);
  const surahName = locale === "ar" ? surahMeta.ar : surahMeta.en;
  const editionLabel = getReciterEditionLabel(edition, locale);
  const rewaya = locale === "ar" ? edition.rewayaAr : edition.rewayaEn;
  const path = `/listen-quran/reciter/${editionId}/${surahNumber}`;
  const base = edition.server.endsWith("/") ? edition.server : `${edition.server}/`;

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
            name: reciterName,
            url: localizedUrl(locale, `/listen-quran/reciter/${editionId}`),
          },
          {
            name: surahName,
            url: localizedUrl(locale, path),
          },
        ]}
      />
      <SurahAudioJsonLd
        locale={locale}
        name={`${surahName} — ${reciterName}`}
        description={translate(locale, "seo.reciterSurah.description", {
          surah: surahName,
          reciter: reciterName,
          rewaya,
          edition: editionLabel,
        })}
        contentUrl={`${base}${String(surahNumber).padStart(3, "0")}.mp3`}
        pageUrl={localizedUrl(locale, path)}
      />
      {children}
    </>
  );
}
