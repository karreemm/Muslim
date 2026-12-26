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
import { ContentDivider } from "@/components/ui/ContentDivider";
import { AppIcon } from "@/components/icons/AppIcon";
import ShareModal from "@/components/modals/ShareModal";
import { hadithBooks } from "@/constants/hadithData";
import { useFavoriteHadiths } from "@/context/favourites/FavoriteHadithsContext";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import type { DailyHadith } from "@/lib/services/daily/dailyContent";
import { getDailySharePath } from "@/lib/services/daily/dailyContent";
import { SITE_URL } from "@/lib/site";

interface DailyHadithCardProps {
  hadith: DailyHadith;
  onHide?: () => void;
}

export default function DailyHadithCard({
  hadith,
  onHide,
}: DailyHadithCardProps) {
  const router = useRouter();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { favoriteHadiths, addFavoriteHadith, removeFavoriteHadith } =
    useFavoriteHadiths();
  const isArabic = language === "ar";

  const isFav = favoriteHadiths.some(
    (item) =>
      item.numberEn === hadith.hadith_number &&
      item.bookId === hadith.bookSlug,
  );

  const shareUrl = useMemo(() => {
    const path = localizePath(
      language,
      getDailySharePath("hadith", hadith.id),
    );
    const origin =
      typeof window !== "undefined" ? window.location.origin : SITE_URL;
    return `${origin}${path}`;
  }, [hadith.id, language]);

  const bookName = isArabic
    ? (hadithBooks.find((book) => book.slug === hadith.bookSlug)?.name_ar ??
      hadith.collection)
    : hadith.collection;

  const referenceLabel = isArabic
    ? t("daily.hadithReference", {
        book: bookName,
        number: hadith.hadith_number,
      })
    : hadith.reference;

  const gradeLower = hadith.grade.toLowerCase();
  const gradeLabel =
    gradeLower.includes("da")
      ? t("hadith.chapter.da`eef")
      : gradeLower === "hasan"
        ? t("hadith.chapter.hasan")
        : gradeLower === "sahih"
          ? t("hadith.chapter.sahih")
          : hadith.grade;

  const toggleFavorite = () => {
    if (isFav) {
      removeFavoriteHadith(hadith.hadith_number, hadith.bookSlug);
      return;
    }

    addFavoriteHadith({
      text: hadith.text_ar,
      textEn: hadith.text_en,
      narratorEn: hadith.narrator,
      status: hadith.grade,
      nameAr: hadith.collection,
      nameEn: hadith.collection,
      numberAr: String(hadith.hadith_number),
      numberEn: hadith.hadith_number,
      bookId: hadith.bookSlug,
      chapterId: hadith.chapterNumber,
    });
  };

  const openHadith = () => {
    router.push(
      localizePath(
        language,
        `/read-hadith/book/${hadith.bookSlug}/chapter/${hadith.chapterNumber}?hadith=${hadith.hadith_number}`,
      ),
    );
  };

  return (
    <DailyCardLayout
      type="hadith"
      onHide={onHide}
      meta={
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-block max-w-full break-words rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            {referenceLabel}
          </span>
          {gradeLabel ? (
            <span className="inline-flex items-center rounded-full border border-success/20 bg-success/10 px-3 py-1 text-xs font-semibold text-success">
              {gradeLabel}
            </span>
          ) : null}
        </div>
      }
      actions={
        <>
          <button
            type="button"
            onClick={openHadith}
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
            title={`${t("daily.hadithTitle")} - ${hadith.reference}`}
            className={dailyActionIconClass}
          />
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-center text-sm font-semibold text-primary sm:text-base">
          {t("daily.prophetSaid")}
        </p>

        <p
          dir="rtl"
          lang="ar"
          className="text-center text-base font-medium leading-loose text-foreground sm:text-lg"
        >
          {hadith.text_ar}
        </p>

        {!isArabic && hadith.text_en ? (
          <>
            <ContentDivider />
            <p
              dir="ltr"
              lang="en"
              className="text-center font-sans text-sm leading-relaxed text-muted-foreground sm:text-base"
            >
              {hadith.text_en}
            </p>
          </>
        ) : null}
      </div>
    </DailyCardLayout>
  );
}
