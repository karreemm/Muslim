import { Suspense } from "react";
import ReciterSurahClient from "./ReciterSurahClient";

export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ReciterSurahClient />
    </Suspense>
  );
}
