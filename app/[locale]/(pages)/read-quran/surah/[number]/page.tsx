import { Suspense } from "react";
import { surahNames } from "@/constants/quranData";
import { QuranTextContent } from "@/components/seo/QuranTextContent";
import { isLocale } from "@/lib/i18n";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { createMetadata, localizedUrl } from "@/lib/seo";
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
  const surahNumber = Number(number);

  return (
    <>
      {isLocale(locale) && surahNumber >= 1 && surahNumber <= 114 ? (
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
              name:
                locale === "ar"
                  ? (surahNames[surahNumber - 1]?.ar ?? `سورة ${surahNumber}`)
                  : (surahNames[surahNumber - 1]?.en ?? `Surah ${surahNumber}`),
              url: localizedUrl(locale, `/read-quran/surah/${surahNumber}`),
            },
          ]}
        />
      ) : null}
      <Suspense fallback={<div className="min-h-[50vh]" />}>
        <SurahClient />
      </Suspense>
      {isLocale(locale) && surahNumber >= 1 && surahNumber <= 114 ? (
        <QuranTextContent locale={locale} surahNumber={surahNumber} />
      ) : null}
    </>
  );
}
