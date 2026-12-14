import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createMetadata } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import { getSadaqaRecordBySlug } from "@/lib/sadaqaGarya/sadaqaGaryaStore";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const record = await getSadaqaRecordBySlug(slug);
  if (!record) notFound();

  const name = locale === "ar" ? record.nameAr : record.nameEn;

  return createMetadata({
    locale,
    title: translate(locale, "seo.sadaqaMemorial.title", { name }),
    description: translate(locale, "seo.sadaqaMemorial.description", { name }),
    path: `/sadaqa-garya/${slug}`,
    noIndex: !record.indexable,
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
