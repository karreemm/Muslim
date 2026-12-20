"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconExternalLink,
} from "@tabler/icons-react";

import DailyCardLayout, {
  dailyActionIconClass,
} from "@/components/daily/DailyCardLayout";
import { AppIcon } from "@/components/icons/AppIcon";
import ShareModal from "@/components/modals/ShareModal";
import { QuranBasmalaLine } from "@/components/quran/QuranBasmalaLine";
import { PageQuote } from "@/components/ui/PageQuote";
import { useSavedAyahs } from "@/context/features/SavedAyahsContext";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { showAppLoader } from "@/lib/loading";
import type { DailyAyah } from "@/lib/services/daily/dailyContent";
import { getDailySharePath } from "@/lib/services/daily/dailyContent";
import { SITE_URL } from "@/lib/site";
import { toArabicNumber } from "@/utils/helpers";

interface DailyAyahCardProps {
  ayah: DailyAyah;
  onHide?: () => void;
}

export default function DailyAyahCard({ ayah, onHide }: DailyAyahCardProps) {
  const router = useRouter();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { savedAyahs, saveAyah, removeAyah } = useSavedAyahs();
  const isArabic = language === "ar";
  const [quranState, setQuranState] = useState<{
    id: number;
    lang: "ar" | "en";
  }>({ id: ayah.id, lang: "ar" });
  const quranLang = quranState.id === ayah.id ? quranState.lang : "ar";

  const setQuranLang = (lang: "ar" | "en") => {
    setQuranState({ id: ayah.id, lang });
  };

  const isSaved = savedAyahs.some(
    (item) =>
      String(item.SurahNumber) === String(ayah.surah_number) &&
      item.ayahNumberEn === ayah.ayah_number,
  );

  const shareUrl = useMemo(() => {
    const path = localizePath(language, getDailySharePath("ayah", ayah.id));
    const origin =
      typeof window !== "undefined" ? window.location.origin : SITE_URL;
    return `${origin}${path}`;
  }, [ayah.id, language]);

  const quote = useMemo(
    () => ({
      text: ayah.text_ar,
      codeV2: ayah.code_v2?.length ? ayah.code_v2 : [],
      page: ayah.page,
    }),
    [ayah.code_v2, ayah.page, ayah.text_ar],
  );

  const savedAyah = {
    surahNameEn: ayah.surah_name_en,
    surahNameAr: ayah.surah_name_ar,
    ayahNumberEn: ayah.ayah_number,
    ayahNumberAr: toArabicNumber(ayah.ayah_number),
    text: ayah.text_ar,
    SurahNumber: ayah.surah_number,
  };

  const toggleSaved = () => {
    if (isSaved) {
      removeAyah(savedAyah);
    } else {
      saveAyah(savedAyah);
    }
  };

  const openAyah = () => {
    const href = localizePath(
      language,
      `/read-quran/surah/${ayah.surah_number}?ayah=${ayah.ayah_number}`,
    );
    showAppLoader();
    requestAnimationFrame(() => router.push(href));
  };

  const showArabic = isArabic || quranLang === "ar";

  return (
    <DailyCardLayout
      type="ayah"
      onHide={onHide}
      meta={
        <span className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold leading-none text-primary">
          <span className="break-words">
            {t("daily.surahPrefix")}{" "}
            {isArabic ? ayah.surah_name_ar : ayah.surah_name_en}
          </span>
          <span
            aria-hidden="true"
            className="h-3 w-px shrink-0 bg-primary/30"
          />
          <span className="inline-flex shrink-0 items-center justify-center leading-none">
            {isArabic
              ? toArabicNumber(ayah.ayah_number)
              : ayah.ayah_number}
          </span>
        </span>
      }
      actions={
        <>
          <button
            type="button"
            onClick={openAyah}
            aria-label={t("daily.open")}
            title={t("daily.open")}
            className={dailyActionIconClass}
          >
            <AppIcon icon={IconExternalLink} className="text-lg" />
          </button>
          <button
            type="button"
            onClick={toggleSaved}
            aria-label={isSaved ? t("daily.savedAyah") : t("daily.saveAyah")}
            title={isSaved ? t("daily.savedAyah") : t("daily.saveAyah")}
            className={
              isSaved
                ? "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-primary/40 bg-primary/15 text-primary transition-all duration-200 hover:bg-primary hover:text-primary-foreground active:scale-95"
                : dailyActionIconClass
            }
          >
            <AppIcon
              icon={isSaved ? IconBookmarkFilled : IconBookmark}
              className="text-lg"
            />
          </button>
          <ShareModal
            size="xl"
            url={shareUrl}
            title={`${t("daily.ayahTitle")} - ${ayah.reference}`}
            className={dailyActionIconClass}
          />
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="w-full text-center text-2xl leading-none text-primary sm:text-3xl">
          <QuranBasmalaLine />
        </div>

        {!isArabic ? (
          <div
            data-quran-lang-toggle=""
            role="group"
            aria-label={t("daily.quranLanguage")}
            dir="ltr"
            className="inline-flex w-fit items-center gap-0.5 self-center rounded-full border border-border/60 bg-secondary/40 p-0.5"
          >
            <button
              type="button"
              onClick={() => setQuranLang("ar")}
              aria-pressed={quranLang === "ar"}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                quranLang === "ar"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("daily.quranAr")}
            </button>
            <button
              type="button"
              onClick={() => setQuranLang("en")}
              aria-pressed={quranLang === "en"}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                quranLang === "en"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("daily.quranEn")}
            </button>
          </div>
        ) : null}

        {showArabic ? (
          quote.codeV2.length > 0 ? (
            <PageQuote quote={quote} className="mb-0" />
          ) : (
            <p
              dir="rtl"
              lang="ar"
              className="quran-text text-center text-xl text-foreground sm:text-2xl"
            >
              {ayah.text_ar}
            </p>
          )
        ) : (
          <p
            dir="ltr"
            lang="en"
            className="text-center font-sans text-base leading-relaxed text-foreground sm:text-lg"
          >
            {ayah.translation_en}
          </p>
        )}
      </div>
    </DailyCardLayout>
  );
}
