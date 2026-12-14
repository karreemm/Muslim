import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/ui/PageShell";
import { Skeleton } from "@/components/ui/Skeleton";
import { createMetadata } from "@/lib/seo";
import { isLocale, translate } from "@/lib/i18n";
import SearchAyah from "./SearchAyah";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const query = await searchParams;
  const hasQuery = Object.prototype.hasOwnProperty.call(query, "q");

  return createMetadata({
    locale,
    title: translate(locale, "seo.searchAyah.title"),
    description: translate(locale, "seo.searchAyah.description"),
    path: "/search-ayah",
    noIndex: hasQuery,
  });
}

function SearchAyahFallback() {
  return (
    <PageShell width="content">
      <div className="mb-10 flex flex-col items-center gap-3">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="mb-10 h-16 w-full rounded-2xl" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    </PageShell>
  );
}

export default function SearchAyahPage() {
  return (
    <Suspense fallback={<SearchAyahFallback />}>
      <SearchAyah />
    </Suspense>
  );
}
