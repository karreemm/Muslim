import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createMetadata } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; number: string }>;
}): Promise<Metadata> {
  const { locale, number } = await params;
  if (!isLocale(locale)) return {};

  const juzNumber = Number(number);
  if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) {
    notFound();
  }

  return createMetadata({
    locale,
    title: translate(locale, "seo.juz.title", { number: juzNumber }),
    description: translate(locale, "seo.juz.description", { number: juzNumber }),
    path: `/read-quran/juz/${juzNumber}`,
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
