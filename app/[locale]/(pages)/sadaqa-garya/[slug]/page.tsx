import { notFound } from "next/navigation";
import { getSadaqaRecordBySlug } from "@/lib/sadaqaGarya/sadaqaGaryaStore";
import DeceasedClient from "./DeceasedClient";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const record = await getSadaqaRecordBySlug(slug);
  if (!record) notFound();

  return <DeceasedClient slug={slug} initialRecord={record} />;
}
