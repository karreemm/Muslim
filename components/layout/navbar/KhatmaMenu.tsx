"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { IconLayoutGrid } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { stripLocaleFromPathname } from "@/lib/i18n";
import { useOffline } from "@/context/features/OfflineContext";
import { isOnlineOnlyNavId } from "@/lib/offline/features";
import { isDestinationActive, type NavDestination } from "@/constants/navigation";

interface KhatmaMenuProps {
  routes: readonly NavDestination[];
}

/** Compact icon-only dropdown for khatmat and saved items. */
export default function KhatmaMenu({ routes }: KhatmaMenuProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { isOnline } = useOffline();
  const pathname = usePathname();
  const activePath = stripLocaleFromPathname(pathname);
  const isArabic = language === "ar";
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const isGroupActive = routes.some((route) => isDestinationActive(route, activePath));

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const open = () => {
    clearCloseTimer();
    setIsOpen(true);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => setIsOpen(false), 120);
  };

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => () => clearCloseTimer(), []);

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={open}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={t("navbar.mySaved")}
        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all duration-200 ${
          isGroupActive
            ? "border-primary/30 bg-primary/10 text-primary"
            : "border-transparent text-foreground/70 hover:border-border/60 hover:bg-secondary/50 hover:text-primary"
        }`}
      >
        <AppIcon icon={IconLayoutGrid} className="text-xl" />
      </button>

      {isOpen ? (
        <div
          role="menu"
          className={`absolute z-[60] mt-2 w-56 overflow-hidden rounded-2xl border border-border/50 bg-popover/95 text-popover-foreground shadow-2xl shadow-primary/10 backdrop-blur-xl animate-in fade-in slide-in-from-top-1 duration-200 ${
            isArabic ? "left-0 text-right" : "right-0 text-left"
          }`}
        >
          <div className="border-b border-border/50 bg-muted/30 px-4 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t("navbar.mySaved")}
            </span>
          </div>

          <div className="py-1">
            {routes.map((route) => {
              const active = isDestinationActive(route, activePath);
              const disabled = !isOnline && isOnlineOnlyNavId(route.id);
              return (
                <Link
                  key={route.id}
                  href={route.href}
                  role="menuitem"
                  onClick={(event) => {
                    if (disabled) {
                      event.preventDefault();
                      return;
                    }
                    setIsOpen(false);
                  }}
                  aria-disabled={disabled || undefined}
                  title={disabled ? t("offline.needsInternet") : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-3 px-4 py-2.5 text-sm transition-all duration-200 ${
                    disabled
                      ? "cursor-not-allowed opacity-45"
                      : active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-popover-foreground hover:bg-secondary/50 hover:text-primary"
                  } ${isArabic ? "hover:pr-5" : "hover:pl-5"}`}
                >
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                      active
                        ? "bg-primary/20"
                        : "bg-secondary/50 group-hover:bg-primary/10"
                    }`}
                  >
                    <AppIcon icon={route.icon} className="text-xs" />
                  </div>
                  <span>{t(route.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
