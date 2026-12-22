import type { Metadata } from "next";
import OnlineOnly from "@/components/offline/OnlineOnly";
import { createMetadata } from "@/lib/seo";
import { isLocale } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  return createMetadata({
    locale,
    title: "Insights",
    description: "Private website analytics dashboard.",
    path: "/insights",
    noIndex: true,
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <OnlineOnly>{children}</OnlineOnly>;
}
