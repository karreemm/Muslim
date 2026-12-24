"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IconSearch } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import { reciters } from "@/constants/recitersData";
import {
  getReciterByEveryAyahId,
  getReciterSearchText,
  compareReciterNames,
} from "@/lib/reciters/registry";
import { matchesSearchTokens } from "@/utils/helpers";
import { useTranslation } from "@/hooks/general/useTranslation";

interface ReciterPickerListProps {
  language: string;
  reciterId: string;
  availableIds?: readonly string[];
  onSelect: (reciterId: string) => void;
  variant?: "popover" | "sheet";
  maxHeightClass?: string;
  autoFocus?: boolean;
}

export default function ReciterPickerList({
  language,
  reciterId,
  availableIds,
  onSelect,
  variant = "popover",
  maxHeightClass = "max-h-64",
  autoFocus = false,
}: ReciterPickerListProps) {
  const { t } = useTranslation();
  const isArabic = language === "ar";
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  const filtered = useMemo(() => {
    const available = availableIds ? new Set(availableIds) : null;
    const base = available
      ? reciters.filter((reciter) => available.has(reciter.id))
      : reciters;
    const matches = !query.trim()
      ? base
      : base.filter((reciter) => {
          const canonical = getReciterByEveryAyahId(reciter.id);
          return matchesSearchTokens(
            `${getReciterSearchText(canonical)} ${reciter.NameEn} ${reciter.NameAr}`,
            query,
          );
        });
    return [...matches].sort((a, b) =>
      compareReciterNames(
        isArabic ? a.NameAr : a.NameEn,
        isArabic ? b.NameAr : b.NameEn,
        language,
      ),
    );
  }, [availableIds, query, isArabic, language]);

  useEffect(() => {
    const element = listRef.current;
    if (!element) return;

    const update = () => {
      const hasOverflow = element.scrollHeight > element.clientHeight + 1;
      const atBottom =
        element.scrollTop + element.clientHeight >= element.scrollHeight - 2;
      setCanScroll(hasOverflow && !atBottom);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });

    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [filtered.length]);

  const itemClass =
    variant === "sheet"
      ? "w-full text-start px-4 py-3 rounded-xl text-sm transition-all flex items-center gap-3 mb-1 text-foreground hover:bg-muted active:scale-[0.98]"
      : "w-full text-start px-4 py-3 text-sm transition-colors flex items-center gap-3 text-foreground hover:bg-muted";

  return (
    <div className="flex flex-col">
      <div className="p-2 border-b border-border/60">
        <label className="relative block">
          <span className="absolute inset-y-0 left-3 flex items-center text-foreground/60">
            <AppIcon icon={IconSearch} className="text-sm" />
          </span>
          <input
            type="search"
            value={query}
            autoFocus={autoFocus}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("listenQuran.player.searchReciter")}
            className="w-full rounded-2xl bg-background/70 border border-border/60 py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
          />
        </label>
      </div>

      <div
        ref={listRef}
        className={`${
          canScroll ? "scroll-fade-bottom" : ""
        } ${maxHeightClass} overflow-y-auto overscroll-contain py-1`}
      >
        {filtered.map((reciter) => {
          const isSelected = reciter.id === reciterId;
          return (
            <button
              key={reciter.id}
              type="button"
              onClick={() => onSelect(reciter.id)}
              className={`${itemClass} ${isSelected ? "bg-primary/10 text-primary font-semibold" : ""}`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${isSelected ? "border-primary" : "border-muted-foreground/30"}`}
                aria-hidden="true"
              >
                {isSelected ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block break-words">
                  {isArabic ? reciter.NameAr : reciter.NameEn}
                </span>
              </span>
            </button>
          );
        })}

        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {t("listenQuran.player.noReciters")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
