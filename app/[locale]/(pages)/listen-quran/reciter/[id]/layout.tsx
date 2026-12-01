import type { Metadata } from "next";
import mp3quranIndex from "@/data/audio/mp3quran-index.json";
import { LEGACY_RECITER_MAP } from "@/lib/services/listenQuran/mp3quran";
import { getReciterByMp3QuranId, getReciterName } from "@/lib/reciters/registry";
import { createMetadata } from "@/lib/seo";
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

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
