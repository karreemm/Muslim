import { Suspense } from "react";
import DeceasedClient from "./DeceasedClient";

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <DeceasedClient />
    </Suspense>
  );
}
