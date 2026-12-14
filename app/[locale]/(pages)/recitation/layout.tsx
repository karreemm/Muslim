import type { Metadata } from "next";
import { createMetadata } from "@/lib/seo";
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
    title: translate(locale, "recitation.title"),
    description: translate(locale, "recitation.subtitle"),
    path: "/recitation",
    noIndex: true,
  });
}

export default function RecitationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
