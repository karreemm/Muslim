"use client";

import ShareModal from "@/components/modals/ShareModal";
import { AppIcon } from "@/components/icons/AppIcon";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { QuranVerse } from "@/lib/quranLayout/types";
import type { AyahTafseer } from "@/lib/services/readQuran/GetTafseer";
import { toArabicNumber } from "@/utils/helpers";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconChevronDown,
  IconChevronUp,
  IconRefresh,
} from "@tabler/icons-react";

export type TafsirAyahState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: AyahTafseer | null };

interface TafsirAyahCardProps {
  bookLanguage: "ar" | "en";
  ayahNumber: number;
  verse: QuranVerse | null;
  tafsirState: TafsirAyahState | undefined;
  expanded: boolean;
  onToggle: () => void;
  isSaved: boolean;
  onToggleSave: () => void;
  onRetry: () => void;
  shareUrl: string;
  language: "ar" | "en";
}

export default function TafsirAyahCard({
  bookLanguage,
  ayahNumber,
  verse,
  tafsirState,
  expanded,
  onToggle,
  isSaved,
  onToggleSave,
  onRetry,
  shareUrl,
  language,
}: TafsirAyahCardProps) {
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const ayahText = verse?.words
    .filter((word) => word.char_type_name !== "end")
    .map((word) => word.text_uthmani)
    .join(" ");
  const state = tafsirState ?? { status: "loading" as const };
  const tafsirText = state.status === "ready" ? state.data?.text?.trim() : "";
  const ayahLabel = t("tafsir.reader.ayahLabel", {
    number: isArabic ? toArabicNumber(ayahNumber) : ayahNumber,
  });

  return (
    <article
      id={`ayah-${ayahNumber}`}
      className="surface-card scroll-mt-24 overflow-hidden p-4 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-primary">{ayahLabel}</span>

        <div className="flex items-center gap-3">
          <ShareModal size="xl" url={shareUrl} />
          <button
            type="button"
            onClick={onToggleSave}
            aria-label={
              isSaved
                ? t("tafsir.reader.savedInMyTafsir")
                : t("tafsir.reader.saveToMyTafsir")
            }
            title={
              isSaved
                ? t("tafsir.reader.savedInMyTafsir")
                : t("tafsir.reader.saveToMyTafsir")
            }
            aria-pressed={isSaved}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 ${
              isSaved
                ? "bg-primary/10 text-primary"
                : "bg-secondary/50 text-muted-foreground hover:bg-primary/10 hover:text-primary"
            }`}
          >
            <AppIcon
              icon={isSaved ? IconBookmarkFilled : IconBookmark}
              className="text-lg"
            />
          </button>
        </div>
      </div>

      <div dir="rtl" className="rounded-2xl bg-secondary/20 px-4 py-5">
        {ayahText ? (
          <p className="quran-text text-lg leading-loose text-foreground sm:text-xl">
            {ayahText}
          </p>
        ) : (
          <div className="h-14 w-full animate-pulse rounded-xl bg-muted/50" />
        )}
      </div>

      <div className="mt-4 border-t border-border/50 pt-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={`ayah-tafsir-${ayahNumber}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary"
        >
          {expanded
            ? t("tafsir.reader.hideTafsir")
            : t("tafsir.reader.showTafsir")}
          <AppIcon
            icon={expanded ? IconChevronUp : IconChevronDown}
            className="text-xs"
          />
        </button>

        {expanded ? (
          <div
            id={`ayah-tafsir-${ayahNumber}`}
            dir={bookLanguage === "ar" ? "rtl" : "ltr"}
            className="mt-3"
          >
            {state.status === "loading" ? (
              <div className="space-y-2" aria-label={t("tafsir.reader.tafsirLoading")}>
                <div className="h-3 w-full animate-pulse rounded bg-muted" />
                <div className="h-3 w-11/12 animate-pulse rounded bg-muted" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
              </div>
            ) : state.status === "error" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <span>{t("tafsir.reader.tafsirError")}</span>
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-destructive/20"
                >
                  <AppIcon icon={IconRefresh} className="text-xs" />
                  {t("tafsir.reader.retry")}
                </button>
              </div>
            ) : tafsirText ? (
              <p
                className="text-sm leading-[1.9] text-foreground sm:text-base"
                style={{
                  textAlign: bookLanguage === "ar" ? "justify" : "left",
                  wordSpacing: bookLanguage === "ar" ? "0.05em" : "normal",
                }}
              >
                {tafsirText}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("tafsir.reader.tafsirEmpty")}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}
