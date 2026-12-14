"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/context/general/LanguageContext";
import Pagination from "@/components/general/Pagination";
import DisplayZekr from "../../components/DisplayZekr";
import DisplayAzkar from "../../components/DisplayAzkar";
import { AzkarCategories } from "@/constants/azkarData";
import { getAzkarCategoryCountSync } from "@/lib/services/azkar/GetAzkar";
import { useTranslation } from "@/hooks/general/useTranslation";

import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconLoader2 } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface CategoryPageProps {
  categoryId: string;
  categoryNameEn: string;
  categoryNameAr: string;
}

export default function CategoryPage({
  categoryId: initialCategoryId,
  categoryNameEn: initialCategoryNameEn,
  categoryNameAr: initialCategoryNameAr,
}: CategoryPageProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";

  const category =
    AzkarCategories.find((item) => item.id === initialCategoryId) ?? null;
  const categoryId = category?.id ?? initialCategoryId;
  const categoryNameEn = category?.en ?? initialCategoryNameEn;
  const categoryNameAr = category?.ar ?? initialCategoryNameAr;
  const totalCount = category
    ? getAzkarCategoryCountSync(category.ar) || category.number
    : 0;
  const totalPages = Math.ceil(totalCount / 5);

  const [zekrNumberEn, setZekrNumberEn] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading] = useState(false);

  useEffect(() => {
    const syncZekrFromUrl = () => {
      const zekrNumber = new URLSearchParams(window.location.search).get("zekr");
      setZekrNumberEn(zekrNumber ? parseInt(zekrNumber, 10) || null : null);
    };

    syncZekrFromUrl();
    window.addEventListener("popstate", syncZekrFromUrl);
    return () => window.removeEventListener("popstate", syncZekrFromUrl);
  }, [categoryId]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setZekrNumberEn(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PageShell
      decorations={
        <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
      }
    >
      <PageHeader title={isArabic ? categoryNameAr : categoryNameEn} />

      <div className="mx-auto max-w-4xl">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="flex flex-col items-center gap-4">
              <AppIcon
                icon={IconLoader2}
                className="text-4xl text-primary animate-spin"
              />
              <p className="text-muted-foreground">{t("common.loading")}</p>
            </div>
          </div>
        ) : zekrNumberEn !== null ? (
          <DisplayZekr zekrNumber={zekrNumberEn} categoryId={categoryNameAr} />
        ) : (
          <DisplayAzkar
            startingNumber={(currentPage - 1) * 5 + 1}
            categoryId={categoryNameAr}
          />
        )}
      </div>

      {totalPages > 1 && zekrNumberEn === null && (
        <div className="mt-12">
          <Pagination
            totalPages={totalPages}
            onPageChange={handlePageChange}
            currentPage={currentPage}
          />
        </div>
      )}
    </PageShell>
  );
}
