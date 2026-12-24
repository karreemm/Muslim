"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/i18n/LocalizedLink";

import { useMainNavbarOffset } from "@/hooks/general/useMainNavbarOffset";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useListeningFocusLock } from "@/hooks/readQuran";
import { hidePopover, showPopover } from "@/utils/helpers";
import {
  IconArrowLeft,
  IconArrowRight,
  IconLock,
  IconLockOpen,
  IconPlayerPlay,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import IconPageDouble from "@/components/icons/IconPageDouble";
import IconPageSingle from "@/components/icons/IconPageSingle";
import type { QuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";
import type { QuranReaderMode } from "@/lib/quranLayout/pageMetadata";
import QuranPageContextBar from "./QuranPageContextBar";

type NeighborNav = {
  href: string;
  title: string;
  popoverId?: string;
};

interface QuranReadingControlsProps {
  language: string;
  title: string;
  playLabel?: string;
  onPlay?: () => void;
  playDisabled?: boolean;
  previousLabel: string;
  nextLabel: string;
  previous?: NeighborNav;
  next?: NeighborNav;
  playVariant?: "primary" | "accent";
  pagesPerView?: QuranPagesPerView;
  onPagesPerViewChange?: (value: QuranPagesPerView) => void;
  onePageLabel?: string;
  twoPagesLabel?: string;
  mode?: QuranReaderMode;
  pageNumbers?: number[];
  currentPage?: number | null;
  surahNumber?: number;
  juzNumber?: number;
  wirdRow?: React.ReactNode;
}

export default function QuranReadingControls({
  language,
  title,
  playLabel,
  onPlay,
  playDisabled = false,
  previousLabel,
  nextLabel,
  previous,
  next,
  playVariant = "primary",
  pagesPerView,
  onPagesPerViewChange,
  onePageLabel = "",
  twoPagesLabel = "",
  mode,
  pageNumbers,
  currentPage,
  surahNumber,
  juzNumber,
  wirdRow,
}: QuranReadingControlsProps) {
  const { t } = useTranslation();
  const { isOnline } = useOffline();
  const { hasReadSurahAudio } = useOfflineAudio();
  const { toggleListeningFocusLocked } = useQuranAudio();
  const { isListeningActive, isListeningFocusLocked } = useListeningFocusLock(
    pageNumbers ?? [],
    { lockScroll: false },
  );
  const mainNavbarOffset = useMainNavbarOffset();
  const controlsRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isStuck, setIsStuck] = useState(false);
  const isArabic = language === "ar";

  useEffect(() => {
    const root = document.documentElement;
    const updateHeight = () => {
      const height = controlsRef.current?.offsetHeight ?? 0;
      root.style.setProperty("--quran-reading-controls-height", `${height}px`);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    if (controlsRef.current) observer.observe(controlsRef.current);
    window.addEventListener("resize", updateHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeight);
      root.style.removeProperty("--quran-reading-controls-height");
    };
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const updateStuck = () => {
      const sentinelTop = sentinel.getBoundingClientRect().top;
      setIsStuck((previous) => {
        const next = sentinelTop < mainNavbarOffset;
        return previous === next ? previous : next;
      });
    };

    updateStuck();
    window.addEventListener("scroll", updateStuck, { passive: true });
    window.addEventListener("resize", updateStuck);
    return () => {
      window.removeEventListener("scroll", updateStuck);
      window.removeEventListener("resize", updateStuck);
    };
  }, [mainNavbarOffset]);

  const playButtonClass =
    playVariant === "accent"
      ? "bg-accent text-accent-foreground shadow-accent/25 hover:shadow-accent/30"
      : "bg-primary text-primary-foreground shadow-primary/25 hover:shadow-primary/30";
  const offlinePlayAvailable =
    mode === "surah" &&
    surahNumber !== undefined &&
    hasReadSurahAudio(surahNumber);
  const playUnavailable = !isOnline && !offlinePlayAvailable;

  return (
    <>
      <div ref={sentinelRef} className="h-0 w-full" aria-hidden="true" />
      <div
        ref={controlsRef}
        data-quran-reading-controls=""
        className="sticky z-40 w-full border-b border-border bg-background/80 backdrop-blur-xl transition-[top] duration-300 ease-out"
        style={{ top: `${mainNavbarOffset}px` }}
      >
        <div
          className={`mx-auto w-[calc(100%_-_2rem)] max-w-7xl pb-4 lg:py-4 ${
            isStuck
              ? "pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]"
              : "pt-[var(--page-top)]"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex-1">
              {previous && (
                <Link
                  href={previous.href}
                  className="w-fit group flex items-center gap-3 text-muted-foreground transition-colors hover:text-primary"
                  onMouseEnter={() =>
                    previous.popoverId && showPopover(previous.popoverId)
                  }
                  onMouseLeave={() =>
                    previous.popoverId && hidePopover(previous.popoverId)
                  }
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card transition-all group-hover:border-primary/30 group-hover:bg-primary/10">
                    <AppIcon
                      icon={isArabic ? IconArrowRight : IconArrowLeft}
                      className="text-sm"
                    />
                  </div>
                  <div className="hidden text-left sm:block">
                    <span className="block text-xs text-muted-foreground">
                      {previousLabel}
                    </span>
                    <span className=" font-semibold">{previous.title}</span>
                  </div>
                </Link>
              )}
            </div>

            <div className="flex justify-center items-center gap-2 sm:gap-3">
              <h1 className="type-page text-center">{title}</h1>
              {onPlay ? (
                <button
                  onClick={onPlay}
                  disabled={playDisabled || playUnavailable}
                  aria-label={playLabel}
                  title={playUnavailable ? t("offline.needsInternet") : undefined}
                  className={`group inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${playButtonClass}`}
                >
                  <AppIcon icon={IconPlayerPlay} className="text-base sm:text-lg" />
                  <span className="hidden lg:inline-block">{playLabel}</span>
                </button>
              ) : null}

              {isListeningActive ? (
                <button
                  type="button"
                  onClick={toggleListeningFocusLocked}
                  aria-pressed={isListeningFocusLocked}
                  aria-label={t(
                    isListeningFocusLocked
                      ? "readQuran.stopFollowingCurrentAyah"
                      : "readQuran.followCurrentAyah",
                  )}
                  title={t(
                    isListeningFocusLocked
                      ? "readQuran.stopFollowingCurrentAyah"
                      : "readQuran.followCurrentAyah",
                  )}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isListeningFocusLocked
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                  }`}
                >
                  <AppIcon
                    icon={isListeningFocusLocked ? IconLock : IconLockOpen}
                    className="text-base"
                  />
                </button>
              ) : null}

              {pagesPerView !== undefined && onPagesPerViewChange ? (
                <div
                  role="group"
                  aria-label={`${onePageLabel} / ${twoPagesLabel}`}
                  className="hidden items-center gap-0.5 rounded-xl border border-border/60 bg-card p-1 lg:flex"
                >
                  <button
                    type="button"
                    onClick={() => onPagesPerViewChange(1)}
                    aria-pressed={pagesPerView === 1}
                    aria-label={onePageLabel}
                    title={onePageLabel}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      pagesPerView === 1
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    }`}
                  >
                    <IconPageSingle size="1em" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onPagesPerViewChange(2)}
                    aria-pressed={pagesPerView === 2}
                    aria-label={twoPagesLabel}
                    title={twoPagesLabel}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      pagesPerView === 2
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                    }`}
                  >
                    <IconPageDouble size="1em" />
                  </button>
                </div>
              ) : null}
            </div>

            <div className="flex flex-1 justify-end">
              {next && (
                <Link
                  href={next.href}
                  className="w-fit group flex items-center gap-3 text-muted-foreground transition-colors hover:text-primary"
                  onMouseEnter={() => next.popoverId && showPopover(next.popoverId)}
                  onMouseLeave={() => next.popoverId && hidePopover(next.popoverId)}
                >
                  <div className="hidden text-right sm:block">
                    <span className="block text-xs text-muted-foreground">
                      {nextLabel}
                    </span>
                    <span className=" font-semibold">{next.title}</span>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card transition-all group-hover:border-primary/30 group-hover:bg-primary/10">
                    <AppIcon
                      icon={isArabic ? IconArrowLeft : IconArrowRight}
                      className="text-sm"
                    />
                  </div>
                </Link>
              )}
            </div>
          </div>

          {wirdRow}

          {mode && pageNumbers && pageNumbers.length > 0 ? (
            <QuranPageContextBar
              language={language}
              mode={mode}
              pageNumbers={pageNumbers}
              currentPage={currentPage}
              pagesPerView={pagesPerView}
              surahNumber={surahNumber}
              juzNumber={juzNumber}
            />
          ) : null}
        </div>
      </div>
    </>
  );
}
