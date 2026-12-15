import { notFound } from "next/navigation";
import {
  getAzkarCategorySummaries,
  resolveAzkarCategoryId,
} from "@/lib/services/azkar/GetAzkar";
import CategoryClient from "./CategoryClient";

export function generateStaticParams() {
  return getAzkarCategorySummaries("ar").map((category) => ({
    id: category.id,
  }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  const categoryId = resolveAzkarCategoryId(id);
  if (!getAzkarCategorySummaries("ar").some((item) => item.id === categoryId)) {
    notFound();
  }

  return <CategoryClient categoryId={categoryId} />;
}
