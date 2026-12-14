import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AzkarCategories } from "@/constants/azkarData";
import CategoryClient from "./CategoryClient";

export function generateStaticParams() {
  return AzkarCategories.map((category) => ({ id: category.id }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  if (!AzkarCategories.some((category) => category.id === id)) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <CategoryClient />
    </Suspense>
  );
}
