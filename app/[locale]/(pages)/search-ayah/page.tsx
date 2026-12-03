import { Suspense } from "react";

import { PageShell } from "@/components/ui/PageShell";
import { Skeleton } from "@/components/ui/Skeleton";
import SearchAyah from "./SearchAyah";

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
