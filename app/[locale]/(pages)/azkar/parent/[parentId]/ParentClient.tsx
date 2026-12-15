"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import SearchNavbar from "@/components/search/SearchNavbar";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  getAzkarCategoriesByParent,
  getAzkarParents,
} from "@/lib/services/azkar/GetAzkar";
import { useStarredAzkarCategories } from "@/hooks/azkar/useStarredAzkarCategories";
import { matchesSearchTokens } from "@/utils/helpers";
import AzkarCategoryCard from "../../components/AzkarCategoryCard";
import { getAzkarCountLabel } from "../../components/azkarCount";

export default function ParentClient({ parentId }: { parentId: string }) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");
  const { isStarred, toggleStar } = useStarredAzkarCategories();

  const parent = useMemo(
    () => getAzkarParents(language).find((item) => item.id === parentId),
    [language, parentId],
  );
  const categories = useMemo(
    () => getAzkarCategoriesByParent(parentId, language),
    [language, parentId],
  );
  const filteredCategories = useMemo(() => {
    if (!query.trim()) return categories;
    return categories.filter((category) =>
      matchesSearchTokens(`${category.title.ar} ${category.title.en}`, query),
    );
  }, [categories, query]);

  const title = parent ? (isArabic ? parent.title.ar : parent.title.en) : "";

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("azkar.searchCategoriesPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell>
        <PageHeader
          title={title}
          subtitle={
            parent
              ? t("azkar.categoriesCount", { count: parent.categoryCount })
              : undefined
          }
        />

        {filteredCategories.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <p className="text-lg">{t("common.noResults")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCategories.map((category) => (
              <AzkarCategoryCard
                key={category.id}
                category={category}
                language={language}
                isStarred={isStarred(category.id)}
                onToggleStar={() => toggleStar(category.id)}
                starLabel={t("azkar.star")}
                unstarLabel={t("azkar.unstar")}
                itemsCountLabel={getAzkarCountLabel(
                  t,
                  language,
                  category.itemCount,
                )}
              />
            ))}
          </div>
        )}
      </PageShell>
    </>
  );
}
