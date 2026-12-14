import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import ReadHadithPage from "./ReadHadith";

export default async function App({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return <ReadHadithPage locale={locale} />;
}
