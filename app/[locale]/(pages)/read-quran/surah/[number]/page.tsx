import { Suspense } from "react";
import { notFound } from "next/navigation";
import { surahNames } from "@/constants/quranData";
import { QuranTextContent } from "@/components/seo/QuranTextContent";
import { isLocale } from "@/lib/i18n";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { localizedUrl } from "@/lib/seo";
import SurahClient from "./SurahClient";

export function generateStaticParams() {
  return surahNames.map((surah) => ({ number: String(surah.number) }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; number: string }>;
}) {
  const { locale, number } = await params;
  if (!isLocale(locale)) notFound();
  const surahNumber = Number(number);
  const surah = Number.isInteger(surahNumber)
    ? surahNames.find((item) => item.number === surahNumber)
    : undefined;
  if (!surah) notFound();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          {
            name: locale === "ar" ? "الرئيسية" : "Home",
            url: localizedUrl(locale, "/"),
          },
          {
            name: locale === "ar" ? "قراءة القرآن" : "Read Quran",
            url: localizedUrl(locale, "/read-quran"),
          },
          {
            name: locale === "ar" ? surah.ar : surah.en,
            url: localizedUrl(locale, `/read-quran/surah/${surah.number}`),
          },
        ]}
      />
      <Suspense fallback={<div className="min-h-[50vh]" />}>
        <SurahClient />
      </Suspense>
      <QuranTextContent locale={locale} surahNumber={surah.number} />
    </>
  );
}
