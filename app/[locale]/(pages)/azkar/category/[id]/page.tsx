import { Suspense } from "react";
import { AzkarCategories } from "@/constants/azkarData";
import CategoryClient from "./CategoryClient";

export function generateStaticParams() {
  return AzkarCategories.map((category) => ({ id: category.id }));
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <CategoryClient />
    </Suspense>
  );
}
