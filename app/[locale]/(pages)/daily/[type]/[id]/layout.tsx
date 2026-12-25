import type { Metadata } from "next";

import { createMetadata } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import {
  isDailyType,
  resolveDailyRouteItem,
} from "@/lib/services/daily/dailyContent";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; type: string; id: string }>;
}): Promise<Metadata> {
  const { locale, type, id } = await params;
  if (!isLocale(locale) || !isDailyType(type)) return {};

  const item = resolveDailyRouteItem(type, id, locale);
  if (!item) return {};

  return createMetadata({
    locale,
    title: translate(locale, item.titleKey),
    description: item.description,
    path: item.path,
    noIndex: true,
    follow: true,
  });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
