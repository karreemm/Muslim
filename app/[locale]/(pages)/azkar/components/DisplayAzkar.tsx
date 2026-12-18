"use client";

import ShareModal from "@/components/modals/ShareModal";
import { useLanguage } from "@/context/general/LanguageContext";
import { useFavoriteZekrActions } from "@/hooks/azkar/useFavoriteZekrActions";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import type { AzkarItem } from "@/lib/services/azkar/GetAzkar";
import { toArabicNumber } from "@/utils/helpers";
import { IconHeart, IconHeartFilled } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import AzkarSegments from "./AzkarSegments";

interface DisplayAzkarProps {
  items: AzkarItem[];
  categoryId: string;
}

export default function DisplayAzkar({ items, categoryId }: DisplayAzkarProps) {
  const { language } = useLanguage();
  const isArabic = language === "ar";
  const { handleLoveClick, isFavorite } = useFavoriteZekrActions(categoryId);

  return (
    <div className="flex flex-col gap-6">
      {items.map((azkar) => {
        const fav = isFavorite(azkar.number);
        const hasQuranSegment = azkar.segments.some(
          (segment) => segment.type === "quran",
        );
        return (
          <div
            key={`${azkar.id}-${azkar.number}`}
            className="group relative overflow-hidden surface-card transition-all duration-500 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 backdrop-blur-sm"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

            <div className="relative z-10 p-6">
              <div className="mb-5 flex items-start justify-between">
                <div className="inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
                  <span>
                    {isArabic
                      ? toArabicNumber(azkar.number)
                      : azkar.number}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <ShareModal
                    size="xl"
                    url={`${SITE_URL}${localizePath(
                      language,
                      `/azkar/category/${categoryId}?zekr=${azkar.number}`,
                    )}`}
                  />

                  <button
                    type="button"
                    onClick={() => handleLoveClick(azkar)}
                    aria-label={
                      fav
                        ? "Remove from favourites"
                        : "Add to favourites"
                    }
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 ${
                      fav
                        ? "bg-destructive/10 text-destructive"
                        : "bg-secondary/50 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    }`}
                  >
                    <AppIcon
                      icon={fav ? IconHeartFilled : IconHeart}
                      className="text-lg"
                    />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <AzkarSegments
                  segments={azkar.segments}
                  language={language}
                  categoryId={categoryId}
                  itemNumber={azkar.number}
                  itemTotalCount={azkar.totalCount}
                />

                {!isArabic && azkar.translationEn && (
                  <p
                    data-item-translation-en=""
                    className="border-t border-border/30 pt-4 text-center font-sans text-sm leading-relaxed text-muted-foreground md:text-base"
                  >
                    {azkar.translationEn}
                  </p>
                )}

                {azkar.description && (
                  <p className="border-t border-border/30 pt-4 text-center text-sm leading-relaxed text-muted-foreground md:text-base">
                    {azkar.description}
                  </p>
                )}

                {!isArabic && azkar.footnoteEn && (
                  <p
                    data-item-footnote-en=""
                    className="text-center font-sans text-xs leading-relaxed text-muted-foreground/85"
                  >
                    {azkar.footnoteEn}
                  </p>
                )}

                {azkar.reference && !hasQuranSegment && (
                  <p className="text-center text-xs text-muted-foreground">
                    {azkar.reference}
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
