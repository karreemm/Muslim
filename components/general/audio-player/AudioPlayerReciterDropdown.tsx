"use client";

import PlayerIconButton from "@/components/general/PlayerIconButton";
import ReciterPickerList from "@/components/general/audio-player/ReciterPickerList";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { STORAGE_KEYS, writeString } from "@/lib/storage";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useMediaQuery } from "@/hooks/general/useMediaQuery";
import { IconChevronDown, IconMicrophone } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface AudioPlayerReciterDropdownProps {
  language: string;
  reciterId: string;
  isListenPage?: boolean;
  availableReciterIds?: readonly string[];
  showReciterDropdown: boolean;
  setShowReciterDropdown: (value: boolean) => void;
  onReciterChange: (value: string) => void;
  dropdownRef?: React.RefObject<HTMLDivElement | null>;
  micBtnRef?: React.RefObject<HTMLButtonElement | null>;
  triggerVariant?: "icon" | "label";
  reciterName?: string;
  align?: "start" | "end";
}

export default function AudioPlayerReciterDropdown({
  language,
  reciterId,
  isListenPage = false,
  availableReciterIds,
  showReciterDropdown,
  setShowReciterDropdown,
  onReciterChange,
  dropdownRef,
  micBtnRef,
  triggerVariant = "icon",
  reciterName,
  align,
}: AudioPlayerReciterDropdownProps) {
  const isArabic = language === "ar";
  const { t } = useTranslation();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const menuAlignClass =
    align === "start"
      ? "left-0"
      : align === "end"
        ? "right-0"
        : isArabic
          ? "left-0"
          : "right-0";

  return (
    <div className="relative">
      {triggerVariant === "label" ? (
        <button
          ref={micBtnRef}
          disabled={isListenPage}
          onClick={() => setShowReciterDropdown(!showReciterDropdown)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm bg-card text-foreground border border-border/50 hover:border-primary/30 hover:bg-secondary/50 transition-all duration-300 disabled:opacity-50"
        >
          <div className="w-2 h-2 rounded-full bg-primary" />
          <span>{reciterName}</span>
          <AppIcon
            icon={IconChevronDown}
            className={`text-xs transition-transform duration-200 ${showReciterDropdown ? "rotate-180" : ""}`}
          />
        </button>
      ) : (
        <PlayerIconButton
          disabled={isListenPage}
          buttonRef={micBtnRef}
          onClick={() => setShowReciterDropdown(!showReciterDropdown)}
          tooltip={t("listenQuran.player.changeReciter")}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${showReciterDropdown && !isListenPage ? "text-primary bg-secondary ring-2 ring-primary/20" : isListenPage ? "cursor-not-allowed text-muted-foreground/40" : "text-muted-foreground hover:text-primary hover:bg-secondary"}`}
        >
          <AppIcon icon={IconMicrophone} className="text-sm" />
        </PlayerIconButton>
      )}

      {showReciterDropdown && isDesktop && (
        <div
          ref={dropdownRef}
          className={`absolute bottom-[calc(100%+12px)] ${menuAlignClass} w-72 bg-popover/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-border overflow-hidden z-[500] animate-in slide-in-from-bottom-2 fade-in duration-200`}
        >
          <div className="px-4 py-3 bg-muted/50 border-b border-border">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t("listenQuran.player.selectReciter")}
            </span>
          </div>
          <ReciterPickerList
            language={language}
            reciterId={reciterId}
            availableIds={availableReciterIds}
            autoFocus
            onSelect={(id) => {
              onReciterChange(id);
              writeString(STORAGE_KEYS.preferredReciter, id);
              setShowReciterDropdown(false);
            }}
          />
        </div>
      )}

      <BottomSheet
        open={showReciterDropdown && !isDesktop}
        onClose={() => setShowReciterDropdown(false)}
        title={t("listenQuran.player.selectReciter")}
        closeLabel={t("common.close")}
      >
        <ReciterPickerList
          language={language}
          reciterId={reciterId}
          availableIds={availableReciterIds}
          variant="sheet"
          autoFocus
          onSelect={(id) => {
            onReciterChange(id);
            writeString(STORAGE_KEYS.preferredReciter, id);
            setShowReciterDropdown(false);
          }}
        />
      </BottomSheet>
    </div>
  );
}
