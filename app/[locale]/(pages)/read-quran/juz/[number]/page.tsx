import { Suspense } from "react";
import { BreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { QuranTextContent } from "@/components/seo/QuranTextContent";
import { isLocale } from "@/lib/i18n";
import { localizedUrl } from "@/lib/seo";
import JuzClient from "./JuzClient";

export function generateStaticParams() {
  return Array.from({ length: 30 }, (_, index) => ({
    number: String(index + 1),
  }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; number: string }>;
}) {
  const { locale, number } = await params;
  const juzNumber = Number(number);

  return (
    <>
      {isLocale(locale) && juzNumber >= 1 && juzNumber <= 30 ? (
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
                locale === "ar" ? `الجزء ${juzNumber}` : `Juz ${juzNumber}`,
              url: localizedUrl(locale, `/read-quran/juz/${juzNumber}`),
            },
          ]}
        />
      ) : null}
      <Suspense fallback={<div className="min-h-[50vh]" />}>
        <JuzClient />
      </Suspense>
      {isLocale(locale) && juzNumber >= 1 && juzNumber <= 30 ? (
        <QuranTextContent locale={locale} juzNumber={juzNumber} />
      ) : null}
    </>
  );
}
