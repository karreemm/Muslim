import { Suspense } from "react";
import ChapterClient from "./ChapterClient";

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ChapterClient />
    </Suspense>
  );
}
