import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { getAzkarParent, getAzkarParents } from "@/lib/services/azkar/GetAzkar";
import ParentClient from "./ParentClient";

export function generateStaticParams() {
  return getAzkarParents("en").map((parent) => ({ parentId: parent.id }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; parentId: string }>;
}) {
  const { locale, parentId } = await params;
  if (!isLocale(locale) || !getAzkarParent(parentId)) notFound();

  return <ParentClient parentId={parentId} />;
}
