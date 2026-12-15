"use client";

import Link from "@/components/i18n/LocalizedLink";
import { AppIcon } from "@/components/icons/AppIcon";
import type { AzkarCategorySummary } from "@/lib/services/azkar/GetAzkar";
import AzkarCategoryStarButton from "./AzkarCategoryStarButton";
import { getAzkarIcon } from "./azkarIcons";

interface AzkarCategoryCardProps {
  category: AzkarCategorySummary;
  language: string;
  isStarred: boolean;
  onToggleStar: () => void;
  starLabel: string;
  unstarLabel: string;
  itemsCountLabel: string;
}

export default function AzkarCategoryCard({
  category,
  language,
  isStarred,
  onToggleStar,
  starLabel,
  unstarLabel,
  itemsCountLabel,
}: AzkarCategoryCardProps) {
  const isArabic = language === "ar";
  const title = isArabic ? category.title.ar : category.title.en;
  const icon = getAzkarIcon(category.icon);

  return (
    <div className="group relative overflow-hidden surface-card transition-all duration-500 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

      <AzkarCategoryStarButton
        isStarred={isStarred}
        onToggle={onToggleStar}
        label={isStarred ? unstarLabel : starLabel}
        className="absolute end-3 top-3"
      />

      <Link
        href={`/azkar/category/${category.id}`}
        className="relative z-10 flex items-start gap-4 p-5 pe-14"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
          <AppIcon icon={icon} className="text-xl" />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="type-subsection break-words leading-snug transition-colors group-hover:text-primary">
            {title}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {itemsCountLabel}
          </p>
        </div>
      </Link>
    </div>
  );
}
