"use client";

import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import ShareModal from "@/components/modals/ShareModal";
import { useFavoriteZekrActions } from "@/hooks/azkar/useFavoriteZekrActions";
import Link from "@/components/i18n/LocalizedLink";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import type { AzkarItem } from "@/lib/services/azkar/GetAzkar";
import { toArabicNumber } from "@/utils/helpers";
import AzkarSegments from "./AzkarSegments";
import {
  IconArrowLeft,
  IconArrowRight,
  IconHeart,
  IconHeartFilled,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface SingleZekrProps {
  zekr: AzkarItem | null;
  categoryId: string;
}

export default function DisplayZekr({ zekr, categoryId }: SingleZekrProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const { useFavoriteStatus } = useFavoriteZekrActions(categoryId);
  const { isFav, toggle: handleLoveClick } = useFavoriteStatus(zekr);

  if (!zekr) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        <p className="text-lg">{t("common.noResults")}</p>
      </div>
    );
  }

  const hasQuranSegment = zekr.segments.some(
    (segment) => segment.type === "quran",
  );

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/azkar/category/${categoryId}`}
        className="group inline-flex w-fit items-center gap-2 text-muted-foreground transition-colors hover:text-primary"
      >
        <AppIcon
          icon={isArabic ? IconArrowRight : IconArrowLeft}
          className="text-sm transition-transform group-hover:-translate-x-1"
        />
        <span className="font-medium">{t("common.backToList")}</span>
      </Link>

      <div className="group relative overflow-hidden surface-card transition-all duration-500 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 backdrop-blur-sm">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        <div className="relative z-10 p-6">
          <div className="mb-5 flex items-start justify-between">
            <div className="inline-flex items-center rounded-full bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
              <span>
                {isArabic
                  ? toArabicNumber(zekr.number)
                  : zekr.number}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <ShareModal
                size="xl"
                url={`${SITE_URL}${localizePath(
                  language,
                  `/azkar/category/${categoryId}?zekr=${zekr.number}`,
                )}`}
              />

              <button
                type="button"
                onClick={handleLoveClick}
                aria-label={
                  isFav ? "Remove from favourites" : "Add to favourites"
                }
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 ${
                  isFav
                    ? "bg-destructive/10 text-destructive"
                    : "bg-secondary/50 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                }`}
              >
                <AppIcon
                  icon={isFav ? IconHeartFilled : IconHeart}
                  className="text-lg"
                />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <AzkarSegments
              segments={zekr.segments}
              language={language}
              categoryId={categoryId}
              itemNumber={zekr.number}
              itemTotalCount={zekr.totalCount}
            />

            {!isArabic && zekr.translationEn && (
              <p
                data-item-translation-en=""
                className="border-t border-border/30 pt-4 text-center font-sans text-sm leading-relaxed text-muted-foreground md:text-base"
              >
                {zekr.translationEn}
              </p>
            )}

            {zekr.description && (
              <p className="border-t border-border/30 pt-4 text-center text-sm leading-relaxed text-muted-foreground md:text-base">
                {zekr.description}
              </p>
            )}

            {!isArabic && zekr.footnoteEn && (
              <p
                data-item-footnote-en=""
                className="text-center font-sans text-xs leading-relaxed text-muted-foreground/85"
              >
                {zekr.footnoteEn}
              </p>
            )}

            {zekr.reference && !hasQuranSegment && (
              <p className="text-center text-xs text-muted-foreground">
                {zekr.reference}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
