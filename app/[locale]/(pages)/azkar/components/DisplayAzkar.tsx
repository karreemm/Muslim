"use client";

import { useLanguage } from "@/context/general/LanguageContext";

import ShareModal from "@/components/modals/ShareModal";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { useAzkarCategory } from "@/hooks/azkar/useAzkarCategory";
import { useAzkarData } from "@/hooks/azkar/useAzkarData";
import { useFavoriteZekrActions } from "@/hooks/azkar/useFavoriteZekrActions";
import { AzkarCategories } from "@/constants/azkarData";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { AzkarCardSkeleton } from "./AzkarCardSkeleton";
import ZekrCounter from "./ZekrCounter";
import { toArabicNumber } from "@/utils/helpers";
import { IconHash, IconHeart, IconHeartFilled, IconShare2 } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface AzkarPageProps {
  startingNumber: number;
  categoryId: string;
}

export default function DisplayAzkar({ startingNumber, categoryId }: AzkarPageProps) {
  const { language } = useLanguage();
  const isMdOrLarger = useMediaQuery("(min-width: 768px)");
  const isArabic = language === "ar";

  useAzkarCategory(categoryId);
  const { azkarItems, loading } = useAzkarData(categoryId, startingNumber);
  const { handleLoveClick, isFavorite } = useFavoriteZekrActions(categoryId);

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        {[...Array(3)].map((_, i) => (
          <AzkarCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {azkarItems &&
        azkarItems.map((azkar, index) => {
          const zekr = AzkarCategories.find((b) => b.ar === azkar.category);
          const fav = isFavorite(azkar.number!);

          return (
            <div
              key={index}
              className="group relative overflow-hidden surface-card 
                transition-all duration-500 hover:shadow-xl hover:shadow-primary/10 
                hover:border-primary/30 backdrop-blur-sm"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              <div className="relative z-10 p-6">
                <div className="flex items-start justify-between mb-5">
                  <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-bold">
                    <AppIcon icon={IconHash} className="text-xs" />
                    <span>
                      {isArabic ? `${toArabicNumber(azkar.number!)}` : `${azkar.number}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <ShareModal
                      size="xl"
                      url={`${SITE_URL}${localizePath(
                        language,
                        `/azkar/category/${zekr?.id}?zekr=${azkar.number}`,
                      )}`}
                    />

                    <button
                      onClick={() => handleLoveClick(azkar)}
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

                    <ZekrCounter
                      categoryId={categoryId}
                      number={azkar.number!}
                      totalCount={azkar.totalCount}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <p
                    dir="rtl"
                    className="tex-base lg:text-xl leading-loose text-foreground text-center  font-medium"
                  >
                    {azkar.content}
                  </p>

                  {azkar.description && (
                    <p className="text-center text-muted-foreground text-sm md:text-base leading-relaxed pt-4 border-t border-border/30">
                      {azkar.description}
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
