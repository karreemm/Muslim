"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import { IconChevronDown, type Icon as TablerIcon } from "@tabler/icons-react";
import { usePathname } from "next/navigation";

import { AppIcon } from "@/components/icons/AppIcon";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { stripLocaleFromPathname } from "@/lib/i18n";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { isNavDisabledOffline } from "@/lib/offline/features";
import {
  isDestinationActive,
  type NavDestination,
} from "@/constants/navigation";

type NavMenuProps = {
  label: string;
  routes: readonly NavDestination[];
  icon?: TablerIcon;
  columns?: 1 | 2;
};

/** Original desktop dropdown, with an optional two-column Tools layout. */
export default function NavMenu({
  label,
  routes,
  icon,
  columns = 1,
}: NavMenuProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { isOnline } = useOffline();
  const { entries: offlineAudioEntries } = useOfflineAudio();
  const hasOfflineListenAudio = offlineAudioEntries.some(
    (entry) => entry.mode === "surah",
  );
  const pathname = usePathname();
  const activePath = stripLocaleFromPathname(pathname);
  const isArabic = language === "ar";
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const focusFirstRef = useRef(false);
  const panelId = useId();

  const isGroupActive = routes.some((route) =>
    isDestinationActive(route, activePath),
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const open = (focusFirst = false) => {
    clearCloseTimer();
    focusFirstRef.current = focusFirst;
    setIsOpen(true);
  };

  const close = (restoreFocus = false) => {
    clearCloseTimer();
    setIsOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => setIsOpen(false), 120);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !focusFirstRef.current) return;
    focusFirstRef.current = false;

    const frame = window.requestAnimationFrame(() => {
      panelRef.current
        ?.querySelector<HTMLElement>("[data-nav-menu-item]")
        ?.focus();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => open()}
      onMouseLeave={scheduleClose}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.stopPropagation();
          close(true);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            open(true);
          }
        }}
        className={`group inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${
          isGroupActive
            ? "border-primary/30 bg-primary/10 text-primary"
            : "border-transparent text-foreground/80 hover:border-border/60 hover:bg-secondary/50 hover:text-primary"
        }`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-haspopup="menu"
      >
        {icon ? <AppIcon icon={icon} className="text-base" /> : null}
        <span>{label}</span>
        <AppIcon
          icon={IconChevronDown}
          className={`text-xs transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen ? (
        <div
          ref={panelRef}
          id={panelId}
          className={`absolute z-[60] mt-2 overflow-hidden rounded-2xl border border-border/50 bg-popover/95 text-popover-foreground shadow-2xl shadow-primary/10 backdrop-blur-xl animate-in fade-in slide-in-from-top-1 duration-200 ${
            columns === 2
              ? "w-[min(30rem,calc(100vw-2rem))]"
              : "w-56 max-w-[calc(100vw-2rem)]"
          } ${isArabic ? "left-0 text-right" : "right-0 text-left"}`}
          role="menu"
        >
          <div className="flex items-center gap-2 border-b border-border/50 bg-muted/30 px-4 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
          </div>

          <div className={columns === 2 ? "grid grid-cols-2 gap-1 p-1" : "py-1"}>
            {routes.map((route) => {
              const active = isDestinationActive(route, activePath);
              const fullWidth = columns === 2 && !!route.fullWidth;
              const disabled =
                !isOnline &&
                isNavDisabledOffline(route.id, hasOfflineListenAudio);

              return (
                <Fragment key={route.id}>
                  <Link
                    href={route.href}
                    data-nav-menu-item=""
                    onClick={(event) => {
                      if (disabled) {
                        event.preventDefault();
                        return;
                      }
                      close();
                    }}
                    aria-disabled={disabled || undefined}
                    title={
                      disabled ? t("offline.needsInternet") : undefined
                    }
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-3 px-4 text-sm transition-all duration-200 ${
                      fullWidth
                        ? "col-span-2 justify-center py-3.5"
                        : "py-2.5"
                    } ${
                      disabled
                        ? "cursor-not-allowed opacity-45"
                        : active
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-popover-foreground hover:bg-secondary/50 hover:text-primary"
                    } ${
                      fullWidth
                        ? ""
                        : isArabic
                          ? "hover:pr-5"
                          : "hover:pl-5"
                    }`}
                    role="menuitem"
                  >
                    <div
                      className={`flex items-center justify-center transition-colors ${
                        fullWidth
                          ? "h-10 w-10 rounded-xl"
                          : "w-7 h-7 rounded-lg"
                      } ${
                        active
                          ? "bg-primary/20"
                          : "bg-secondary/50 group-hover:bg-primary/10"
                      }`}
                    >
                      <AppIcon
                        icon={route.icon}
                        stroke={fullWidth ? 1.75 : undefined}
                        className={
                          fullWidth
                            ? "text-xl"
                            : route.id === "hadith"
                              ? "text-sm"
                              : "text-xs"
                        }
                      />
                    </div>
                    <span
                      className={
                        fullWidth ? "text-base font-semibold" : undefined
                      }
                    >
                      {t(route.labelKey)}
                    </span>
                    {active && !fullWidth && (
                      <AppIcon
                        icon={IconChevronDown}
                        className={`text-xs text-primary ml-auto ${
                          isArabic ? "rotate-90" : "-rotate-90"
                        }`}
                      />
                    )}
                  </Link>
                  {fullWidth ? (
                    <div
                      aria-hidden="true"
                      className="col-span-2 my-0.5 h-px bg-border/60"
                    />
                  ) : null}
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
