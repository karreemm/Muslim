import type { Metadata } from "next";
import QuranOfflineGate from "@/components/offline/QuranOfflineGate";
import { createMetadata } from "@/lib/seo";
import { QURAN_SURAH_NAMES_FONT_PATH } from "@/lib/quranLayout/config";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return createMetadata({
    locale,
    title: translate(locale, "seo.readQuran.title"),
    description: translate(locale, "seo.readQuran.description"),
    path: "/read-quran",
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link
        rel="preload"
        href={QURAN_SURAH_NAMES_FONT_PATH}
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
      <div data-quran-reader>
        <QuranOfflineGate>{children}</QuranOfflineGate>
      </div>
    </>
  );
}
