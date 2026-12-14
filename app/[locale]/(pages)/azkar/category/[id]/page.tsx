import { notFound } from "next/navigation";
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
  const category = AzkarCategories.find((item) => item.id === id);
  if (!category) {
    notFound();
  }

  return (
    <CategoryClient
      categoryId={category.id}
      categoryNameEn={category.en}
      categoryNameAr={category.ar}
    />
  );
}
