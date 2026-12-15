"use client";

import { useMemo, useState } from "react";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import SearchNavbar from "@/components/search/SearchNavbar";
import { AppIcon } from "@/components/icons/AppIcon";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import {
  getAzkarCategory,
  getAzkarCategorySummaries,
  getAzkarParents,
} from "@/lib/services/azkar/GetAzkar";
import { useStarredAzkarCategories } from "@/hooks/azkar/useStarredAzkarCategories";
import { matchesSearchTokens } from "@/utils/helpers";
import { IconLayoutGrid } from "@tabler/icons-react";
import AzkarCategoryCard from "./components/AzkarCategoryCard";
import { getAzkarIcon } from "./components/azkarIcons";
import { getAzkarCountLabel } from "./components/azkarCount";

export default function AzkarCategoriesPage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");
  const { isStarred, toggleStar } = useStarredAzkarCategories();

  const parents = useMemo(() => getAzkarParents(language), [language]);
  const categories = useMemo(
    () => getAzkarCategorySummaries(language),
    [language],
  );

  const trimmedQuery = query.trim();
  const filteredParents = useMemo(() => {
    if (!trimmedQuery) return parents;
    return parents.filter((parent) =>
      matchesSearchTokens(`${parent.title.ar} ${parent.title.en}`, query),
    );
  }, [parents, query, trimmedQuery]);

  const filteredCategories = useMemo(() => {
    if (!trimmedQuery) return categories;
    return categories.filter((category) => {
      if (
        matchesSearchTokens(`${category.title.ar} ${category.title.en}`, query)
      ) {
        return true;
      }
      const fullCategory = getAzkarCategory(category.id, language);
      return Boolean(
        fullCategory?.items.some((item) =>
          matchesSearchTokens(
            `${item.content} ${item.description} ${item.reference}`,
            query,
          ),
        ),
      );
    });
  }, [categories, query, trimmedQuery, language]);

  const starredCategories = useMemo(
    () => categories.filter((category) => isStarred(category.id)),
    [categories, isStarred],
  );

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("azkar.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell>
        <PageHeader
          title={t("azkar.title")}
          subtitle={t("azkar.subtitle")}
          quote={<RouteQuote quote={ROUTE_QUOTES.azkar} />}
        />

        {trimmedQuery ? (
          <div className="page-stack">
            {filteredCategories.length > 0 ? (
              <section>
                <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  <AppIcon icon={getAzkarIcon("IconBook2")} className="text-base" />
                  {t("azkar.categories")}
                </h2>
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
              </section>
            ) : null}

            {filteredParents.length > 0 ? (
              <section>
                <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  <AppIcon icon={IconLayoutGrid} className="text-base" />
                  {t("azkar.parents")}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredParents.map((parent) => (
                    <ParentCard key={parent.id} parent={parent} isArabic={isArabic} />
                  ))}
                </div>
              </section>
            ) : null}

            {filteredCategories.length === 0 && filteredParents.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <p className="text-lg">{t("common.noResults")}</p>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="page-stack">
            {starredCategories.length > 0 ? (
              <section>
                <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  {t("azkar.starred")}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {starredCategories.map((category) => (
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
              </section>
            ) : null}

            <section>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                {t("azkar.parents")}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {parents.map((parent) => (
                  <ParentCard key={parent.id} parent={parent} isArabic={isArabic} />
                ))}
              </div>
            </section>
          </div>
        )}
      </PageShell>
    </>
  );
}

function ParentCard({
  parent,
  isArabic,
}: {
  parent: ReturnType<typeof getAzkarParents>[number];
  isArabic: boolean;
}) {
  const { t } = useTranslation();
  const title = isArabic ? parent.title.ar : parent.title.en;

  return (
    <Link
      href={`/azkar/parent/${parent.id}`}
      className="group relative overflow-hidden surface-card p-5 transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/10"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative z-10 flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
          <AppIcon icon={getAzkarIcon(parent.icon)} className="text-2xl" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="type-subsection leading-snug transition-colors group-hover:text-primary">
            {title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("azkar.categoriesCount", { count: parent.categoryCount })}
          </p>
        </div>
      </div>
    </Link>
  );
}
