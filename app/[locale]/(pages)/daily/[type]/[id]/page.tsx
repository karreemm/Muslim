import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n";
import {
  isDailyType,
  resolveDailyRouteItem,
} from "@/lib/services/daily/dailyContent";
import DailyDetail from "./DailyDetail";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; type: string; id: string }>;
}) {
  const { locale, type, id } = await params;
  if (!isLocale(locale) || !isDailyType(type)) notFound();

  const item = resolveDailyRouteItem(type, id, locale);
  if (!item) notFound();

  return <DailyDetail payload={item.payload} titleKey={item.titleKey} />;
}
