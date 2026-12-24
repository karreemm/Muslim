"use client";

import { memo, useEffect, useRef } from "react";

import { createPortal } from "react-dom";

import { useLanguage } from "../../../../../../context/general/LanguageContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useAyahAudio } from "@/hooks/readQuran/useAyahAudio";
import { useAyahPopover } from "@/hooks/readQuran/useAyahPopover";
import { useAyahPopoverPosition } from "@/hooks/readQuran/Useayahpopoverposition";
import { useSavedAyahs } from "@/context/features/SavedAyahsContext";
import {
  IconBookmarkFilled,
  IconCircleCheckFilled,
  IconHeadphones,
  IconLanguage,
  IconLoader2,
  IconMicrophone,
  IconPhoto,
  IconRepeat,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import { TafseerIcon } from "@/components/icons/TafseerIcon";
import { KhatmaIcon } from "@/components/icons/KhatmaIcon";
import Link from "@/components/i18n/LocalizedLink";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";

interface AyahPopoverProps {
  isOpen: boolean;
  ayahNumber: number;
  surahNumber: number;
  position: { x: number; y: number };
  onClose: () => void;
  onSave: () => void;
  onOpenTafseer: () => void;
  onOpenTranslation: () => void;
  onConvertToImage?: () => void;
  onStartHifz?: () => void;
  surahNameAr?: string;
  surahNameEn?: string;
  /** Khatma reader mode replaces the normal save-ayah action. */
  khatmaMode?: boolean;
  onSaveToKhatma?: () => void;
  isSavedToKhatma?: boolean;
  /** Continue per-ayah audio through the remaining surahs. */
  listenQueue?: number[];
}

export const AyahPopover: React.FC<AyahPopoverProps> = memo(
  ({
    isOpen,
    ayahNumber,
    surahNumber,
    position,
    onClose,
    onSave,
    onOpenTafseer,
    onOpenTranslation,
    onConvertToImage,
    onStartHifz,
    khatmaMode = false,
    onSaveToKhatma,
    isSavedToKhatma = false,
    listenQueue,
  }) => {
    const { language } = useLanguage();
    const { t } = useTranslation();
    const { isOnline } = useOffline();
    const { hasReadSurahAudio } = useOfflineAudio();
    const { savedAyahs } = useSavedAyahs();

    const isAlreadySaved = savedAyahs.some(
      (item) =>
        String(item.SurahNumber) === String(surahNumber) &&
        item.ayahNumberEn === ayahNumber,
    );

    const { popoverRef, isSaved, handleSaveClick } = useAyahPopover({
      isOpen,
      onClose,
      onSave,
      isAlreadySaved,
    });

    const { isPlaying, isLoadingAudio, handleListenClick } = useAyahAudio(
      surahNumber,
      ayahNumber,
      onClose,
      listenQueue,
    );

    const { contentRef, left, top, POPOVER_WIDTH } = useAyahPopoverPosition(
      position,
      isOpen,
    );

    const khatmaCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );

    useEffect(
      () => () => {
        if (khatmaCloseTimerRef.current) {
          clearTimeout(khatmaCloseTimerRef.current);
        }
      },
      [],
    );

    const handleSaveToKhatmaClick = () => {
      onSaveToKhatma?.();
      if (khatmaCloseTimerRef.current) {
        clearTimeout(khatmaCloseTimerRef.current);
      }
      // Match the normal save-ayah behavior: show the success state briefly,
      // then close the popover.
      khatmaCloseTimerRef.current = setTimeout(() => {
        onClose();
      }, 2000);
    };

    if (!isOpen) return null;

    const listenUnavailable = !isOnline && !hasReadSurahAudio(surahNumber);

    return createPortal(
      <div
        dir={language === "ar" ? "rtl" : "ltr"}
        ref={popoverRef}
        className="fixed z-[9999] rounded-xl shadow-2xl shadow-primary/20
        border border-border/50 bg-card/95 backdrop-blur-xl text-card-foreground
        overflow-hidden transition-all duration-200 ease-out
        min-w-[240px] max-w-[calc(100vw-32px)]"
        style={{
          top: `${top}px`,
          left: `${left}px`,
          width: `${POPOVER_WIDTH}px`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div ref={contentRef}>
          <div className="flex items-center justify-between px-2.5 py-2 border-b border-border/50 bg-muted/30">
            <span className="font-bold text-foreground text-xs">
              {t("readQuran.ayahWithNumber", { number: ayahNumber })}
            </span>
            <button
              onClick={onClose}
              className="rounded-lg transition-all duration-200
              w-7 h-7 flex items-center justify-center
              hover:bg-secondary text-muted-foreground hover:text-foreground"
            >
              <AppIcon icon={IconX} className="text-xs" />
            </button>
          </div>

          <div
            className="p-1 grid grid-cols-2 gap-0.5"
          >
            {khatmaMode ? (
              <button
                onClick={handleSaveToKhatmaClick}
                disabled={isSavedToKhatma}
                aria-live="polite"
                className={`w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-300
                ${
                  isSavedToKhatma
                    ? "bg-success/10 text-success cursor-not-allowed ring-1 ring-success/30"
                    : "hover:bg-secondary text-foreground hover:text-primary"
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-300 ${isSavedToKhatma ? "bg-success/20" : "bg-secondary/50"}`}
                >
                  {isSavedToKhatma ? (
                    <AppIcon icon={IconCircleCheckFilled} className="text-xs" />
                  ) : (
                    <KhatmaIcon className="text-sm" />
                  )}
                </div>
                <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                  {isSavedToKhatma
                    ? t("khatmat.savedAyah")
                    : t("khatmat.saveAyah")}
                </span>
              </button>
            ) : (
              <button
                onClick={handleSaveClick}
                disabled={isSaved}
                aria-live="polite"
                className={`w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-300
                ${
                  isSaved
                    ? "bg-success/10 text-success cursor-not-allowed ring-1 ring-success/30"
                    : "hover:bg-secondary text-foreground hover:text-primary"
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors duration-300 ${isSaved ? "bg-success/20" : "bg-secondary/50"}`}
                >
                  <AppIcon
                    icon={isSaved ? IconCircleCheckFilled : IconBookmarkFilled}
                    className="text-xs"
                  />
                </div>
                <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                  {isSaved ? t("common.saved") : t("readQuran.popover.saveAyah")}
                </span>
              </button>
            )}

            <button
              onClick={handleListenClick}
              disabled={isLoadingAudio || listenUnavailable}
              title={listenUnavailable ? t("offline.needsInternet") : undefined}
              className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
              hover:bg-secondary text-foreground hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                <AppIcon
                  icon={isLoadingAudio ? IconLoader2 : IconHeadphones}
                  className={`text-xs ${isLoadingAudio ? "animate-spin" : ""} ${isPlaying ? "text-primary" : ""}`}
                />
              </div>
              <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                {isLoadingAudio ? t("common.loading") : t("readQuran.popover.listenAyah")}
              </span>
              {isPlaying && (
                <div className="flex gap-0.5 items-end h-3">
                  {[0, 0.1, 0.2, 0.3].map((delay) => (
                    <div
                      key={delay}
                      className="w-0.5 bg-primary animate-pulse"
                      style={{
                        height: "100%",
                        animationDelay: `${delay}s`,
                        animationDuration: "0.6s",
                      }}
                    />
                  ))}
                </div>
              )}
            </button>

            {RECITATION_ENABLED ? (
              <Link
                href={`/recitation?mode=range&surah=${surahNumber}&from=${ayahNumber}`}
                onClick={onClose}
                className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
                hover:bg-secondary text-foreground hover:text-primary"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                  <AppIcon icon={IconMicrophone} className="text-xs" />
                </div>
                <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                  {t("recitation.startFromAyah")}
                </span>
              </Link>
            ) : null}

            <button
              onClick={onStartHifz}
              disabled={!isOnline}
              title={!isOnline ? t("offline.needsInternet") : undefined}
              className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
              hover:bg-secondary text-foreground hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                <AppIcon icon={IconRepeat} className="text-xs" />
              </div>
              <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                {t("readQuran.popover.startHifz")}
              </span>
            </button>

            <button
              onClick={onOpenTafseer}
              disabled={!isOnline}
              title={!isOnline ? t("offline.needsInternet") : undefined}
              className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
              hover:bg-secondary text-foreground hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                <AppIcon icon={TafseerIcon as unknown as TablerIcon} className="text-xs" />
              </div>
              <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                {t("readQuran.popover.viewTafseer")}
              </span>
            </button>

            <button
              onClick={onOpenTranslation}
              disabled={!isOnline}
              title={!isOnline ? t("offline.needsInternet") : undefined}
              className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
              hover:bg-secondary text-foreground hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                <AppIcon icon={IconLanguage} className="text-xs" />
              </div>
              <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                {t("readQuran.popover.viewTranslation")}
              </span>
            </button>

            {onConvertToImage && (
              <button
                onClick={onConvertToImage}
                className="w-full px-1.5 py-2 flex items-center gap-1.5 rounded-lg transition-all duration-200
                hover:bg-secondary text-foreground hover:text-primary"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary/50">
                  <AppIcon icon={IconPhoto} className="text-xs" />
                </div>
                <span className="flex-1 text-start font-medium text-xs leading-tight whitespace-normal break-words">
                  {t("readQuran.popover.convertToImage")}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>,
      document.body,
    );
  },
);

AyahPopover.displayName = "AyahPopover";
