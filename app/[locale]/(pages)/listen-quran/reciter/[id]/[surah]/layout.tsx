import type { Metadata } from "next";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import { surahNames } from "@/constants/quranData";
import { BreadcrumbJsonLd, SurahAudioJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import { LEGACY_RECITER_MAP } from "@/lib/services/listenQuran/mp3quran";
import { getReciterByMp3QuranId, getReciterName } from "@/lib/reciters/registry";

function resolveEdition(id: string) {
  const editionId = LEGACY_RECITER_MAP[id] ?? id;
  return {
    editionId,
    edition: mp3quranIndex.editions.find((item) => item.id === editionId),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string; surah: string }>;
}): Promise<Metadata> {
  const { locale, id, surah } = await params;
  if (!isLocale(locale)) return {};

  const surahNumber = Number.parseInt(surah, 10);
  const surahMeta = surahNames[surahNumber - 1];
  const { editionId, edition } = resolveEdition(id);
  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const reciterName =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition?.nameAr : edition?.nameEn) ??
    (locale === "ar" ? "قارئ القرآن" : "Quran Reciter");
  const surahName =
    (locale === "ar" ? surahMeta?.ar : surahMeta?.en) ??
    (locale === "ar" ? "سورة" : "Surah");
  const rewaya =
    (locale === "ar" ? edition?.rewayaAr : edition?.rewayaEn) ?? "";

  return createMetadata({
    locale,
    title: translate(locale, "seo.reciterSurah.title", {
      surah: surahName,
      reciter: reciterName,
    }),
    description: translate(locale, "seo.reciterSurah.description", {
      surah: surahName,
      reciter: reciterName,
      rewaya,
    }),
    path: `/listen-quran/reciter/${editionId}/${surah}`,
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
  const { editionId, edition } = resolveEdition(id);

  if (!isLocale(locale) || !edition || !surahMeta) {
    return children;
  }

  const reciter = getReciterByMp3QuranId(Number(editionId.split(".")[1]));
  const reciterName =
    getReciterName(reciter, locale) ??
    (locale === "ar" ? edition.nameAr : edition.nameEn);
  const surahName = locale === "ar" ? surahMeta.ar : surahMeta.en;
  const path = `/listen-quran/reciter/${editionId}/${surah}`;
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
          rewaya: locale === "ar" ? edition.rewayaAr : edition.rewayaEn,
        })}
        contentUrl={`${base}${String(surahNumber).padStart(3, "0")}.mp3`}
        pageUrl={localizedUrl(locale, path)}
      />
      {children}
    </>
  );
}
