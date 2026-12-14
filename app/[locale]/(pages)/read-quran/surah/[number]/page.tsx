import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { surahNames } from "@/constants/quranData";
import { QuranTextContent } from "@/components/seo/QuranTextContent";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { isLocale, localizePath, translate } from "@/lib/i18n";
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

  const name = locale === "ar" ? surah.ar : surah.en;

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
            name,
            url: localizedUrl(locale, `/read-quran/surah/${surah.number}`),
          },
        ]}
      />
      <Suspense
        fallback={
          <PageShell width="full" flush>
            <div className="mx-auto w-[92%] max-w-4xl pt-[var(--page-top)] lg:pt-10">
              <PageHeader
                title={name}
                subtitle={translate(locale, "seo.surah.description", { name })}
              />
              <div className="flex justify-center">
                <Link
                  href={localizePath(locale, "/read-quran")}
                  className="text-sm font-semibold text-primary"
                >
                  {translate(locale, "readQuran.title")}
                </Link>
              </div>
            </div>
          </PageShell>
        }
      >
        <SurahClient />
      </Suspense>
      <QuranTextContent locale={locale} surahNumber={surah.number} />
    </>
  );
}
