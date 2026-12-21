"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  IconExternalLink,
  IconHeart,
  IconHeartFilled,
} from "@tabler/icons-react";

import DailyCardLayout, {
  dailyActionIconClass,
} from "@/components/daily/DailyCardLayout";
import { AppIcon } from "@/components/icons/AppIcon";
import { ContentDivider } from "@/components/ui/ContentDivider";
import ShareModal from "@/components/modals/ShareModal";
import { useFavoriteAzkar } from "@/context/favourites/FavoriteAzkarContext";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import {
  formatDailyZekrId,
  getDailySharePath,
  resolveDailyZekrById,
  type DailyZekrRef,
} from "@/lib/services/daily/dailyContent";
import { SITE_URL } from "@/lib/site";
import AzkarSegments from "@/app/[locale]/(pages)/azkar/components/AzkarSegments";

interface DailyZekrCardProps {
  zekrRef: DailyZekrRef;
  onHide?: () => void;
}

export default function DailyZekrCard({
  zekrRef,
  onHide,
}: DailyZekrCardProps) {
  const router = useRouter();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { favoriteAzkar, addFavoriteAzkar, removeFavoriteAzkar } =
    useFavoriteAzkar();
  const isArabic = language === "ar";

  const resolved = useMemo(
    () => resolveDailyZekrById(formatDailyZekrId(zekrRef), language),
    [zekrRef, language],
  );

  const shareUrl = useMemo(() => {
    const path = localizePath(
      language,
      getDailySharePath("zekr", formatDailyZekrId(zekrRef)),
    );
    const origin =
      typeof window !== "undefined" ? window.location.origin : SITE_URL;
    return `${origin}${path}`;
  }, [zekrRef, language]);

  if (!resolved) return null;

  const { categoryId, categoryTitle, item } = resolved;
  const categoryName = isArabic ? categoryTitle.ar : categoryTitle.en;
  const isFav = favoriteAzkar.some(
    (fav) => fav.number === item.number && fav.categoryId === categoryId,
  );
  const hasQuranSegment = item.segments.some(
    (segment) => segment.type === "quran",
  );

  const toggleFavorite = () => {
    if (isFav) {
      removeFavoriteAzkar(item.number, categoryId);
      return;
    }
    addFavoriteAzkar({ ...item, categoryId });
  };

  const openZekr = () => {
    router.push(
      localizePath(
        language,
        `/azkar/category/${categoryId}?zekr=${item.number}`,
      ),
    );
  };

  return (
    <DailyCardLayout
      type="zekr"
      onHide={onHide}
      meta={
        <span className="inline-block max-w-full break-words rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          {categoryName}
        </span>
      }
      actions={
        <>
          <button
            type="button"
            onClick={openZekr}
            aria-label={t("daily.open")}
            title={t("daily.open")}
            className={dailyActionIconClass}
          >
            <AppIcon icon={IconExternalLink} className="text-lg" />
          </button>
          <button
            type="button"
            onClick={toggleFavorite}
            aria-label={
              isFav ? t("daily.removeFavourite") : t("daily.addFavourite")
            }
            title={
              isFav ? t("daily.removeFavourite") : t("daily.addFavourite")
            }
            className={
              isFav
                ? "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive transition-all duration-200 hover:bg-destructive hover:text-destructive-foreground active:scale-95"
                : dailyActionIconClass
            }
          >
            <AppIcon
              icon={isFav ? IconHeartFilled : IconHeart}
              className="text-lg"
            />
          </button>
          <ShareModal
            size="xl"
            url={shareUrl}
            title={`${t("daily.zekrTitle")} - ${categoryName}`}
            className={dailyActionIconClass}
          />
        </>
      }
    >
      <div className="space-y-4">
        <AzkarSegments
          segments={item.segments}
          language={language}
          categoryId={categoryId}
          itemNumber={item.number}
          itemTotalCount={item.totalCount}
        />

        {!isArabic && item.translationEn ? (
          <>
            <ContentDivider />
            <p
              data-item-translation-en=""
              className="text-center font-sans text-sm leading-relaxed text-muted-foreground md:text-base"
            >
              {item.translationEn}
            </p>
          </>
        ) : null}

        {item.description ? (
          <p className="border-t border-border/30 pt-4 text-center text-sm leading-relaxed text-muted-foreground md:text-base">
            {item.description}
          </p>
        ) : null}

        {!isArabic && item.footnoteEn ? (
          <p
            data-item-footnote-en=""
            className="text-center font-sans text-xs leading-relaxed text-muted-foreground/85"
          >
            {item.footnoteEn}
          </p>
        ) : null}

        {item.reference && !hasQuranSegment ? (
          <p className="text-center text-xs text-muted-foreground">
            {item.reference}
          </p>
        ) : null}
      </div>
    </DailyCardLayout>
  );
}
