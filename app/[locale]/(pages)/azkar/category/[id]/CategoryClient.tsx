"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/context/general/LanguageContext";
import Pagination from "@/components/general/Pagination";
import SearchNavbar from "@/components/search/SearchNavbar";
import {
  getAzkarCategory,
  getAzkarCategorySummary,
} from "@/lib/services/azkar/GetAzkar";
import { useTranslation } from "@/hooks/general/useTranslation";
import { matchesSearchTokens } from "@/utils/helpers";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import DisplayZekr from "../../components/DisplayZekr";
import DisplayAzkar from "../../components/DisplayAzkar";
import { getAzkarCountLabel } from "../../components/azkarCount";

const PAGE_SIZE = 5;

export default function CategoryPage({ categoryId }: { categoryId: string }) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [zekrNumber, setZekrNumber] = useState<number | null>(null);

  const category = useMemo(
    () => getAzkarCategory(categoryId, language),
    [categoryId, language],
  );
  const summary = useMemo(
    () => getAzkarCategorySummary(categoryId, language),
    [categoryId, language],
  );
  const categoryTitle = summary
    ? isArabic
      ? summary.title.ar
      : summary.title.en
    : "";

  useEffect(() => {
    const syncZekrFromUrl = () => {
      const value = new URLSearchParams(window.location.search).get("zekr");
      setZekrNumber(value ? Number.parseInt(value, 10) || null : null);
    };
    syncZekrFromUrl();
    window.addEventListener("popstate", syncZekrFromUrl);
    return () => window.removeEventListener("popstate", syncZekrFromUrl);
  }, [categoryId]);

  const filteredItems = useMemo(() => {
    const items = category?.items ?? [];
    if (!query.trim()) return items;
    return items.filter((item) =>
      matchesSearchTokens(
        `${item.content} ${item.description} ${item.reference}`,
        query,
      ),
    );
  }, [category, query]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const selectedZekr =
    zekrNumber !== null
      ? (category?.items.find(
          (item) => item.id === zekrNumber || item.number === zekrNumber,
        ) ?? null)
      : null;

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    setZekrNumber(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: (value) => {
            setQuery(value);
            setCurrentPage(1);
          },
          placeholder: t("azkar.searchAzkarPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <PageHeader
          title={categoryTitle}
          subtitle={getAzkarCountLabel(
            t,
            language,
            category?.itemCount ?? 0,
          )}
        />

        <div className="mx-auto max-w-4xl">
          {zekrNumber !== null ? (
            <DisplayZekr zekr={selectedZekr} categoryId={categoryId} />
          ) : pageItems.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <p className="text-lg">{t("common.noResults")}</p>
            </div>
          ) : (
            <DisplayAzkar items={pageItems} categoryId={categoryId} />
          )}
        </div>

        {zekrNumber === null && totalPages > 1 && (
          <div className="mt-12">
            <Pagination
              totalPages={totalPages}
              onPageChange={handlePageChange}
              currentPage={safePage}
            />
          </div>
        )}
      </PageShell>
    </>
  );
}
