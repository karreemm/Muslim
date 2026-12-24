"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { AppIcon } from "@/components/icons/AppIcon";
import Link from "@/components/i18n/LocalizedLink";
import { useBottomNav } from "@/context/navigation/BottomNavContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { isNavDisabledOffline } from "@/lib/offline/features";
import {
  MORE_DESTINATION,
  getDestination,
  isDestinationActive,
  isDestinationEnabled,
  type NavDestination,
} from "@/constants/navigation";
import { stripLocaleFromPathname } from "@/lib/i18n";
import {
  BOTTOM_NAV_COOKIE,
  BOTTOM_NAV_DESKTOP,
  BOTTOM_NAV_MOBILE,
} from "@/lib/navigationCookie";

export default function BottomNav() {
  const { t } = useTranslation();
  const { isOnline } = useOffline();
  const { entries: offlineAudioEntries } = useOfflineAudio();
  const hasOfflineListenAudio = offlineAudioEntries.some(
    (entry) => entry.mode === "surah",
  );
  const pathname = usePathname();
  const activePath = stripLocaleFromPathname(pathname);
  const { items } = useBottomNav();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");

    const syncCookie = () => {
      document.cookie = `${BOTTOM_NAV_COOKIE}=${
        media.matches ? BOTTOM_NAV_DESKTOP : BOTTOM_NAV_MOBILE
      }; Path=/; Max-Age=31536000; SameSite=Lax`;
    };

    syncCookie();
    media.addEventListener("change", syncCookie);
    return () => media.removeEventListener("change", syncCookie);
  }, []);

  const destinations = items
    .map((id) => getDestination(id))
    .filter(
      (destination): destination is NavDestination =>
        destination !== undefined && isDestinationEnabled(destination),
    );

  const moreIsActive =
    activePath === MORE_DESTINATION.href ||
    !destinations.some((destination) => isDestinationActive(destination, activePath));

  const columns = destinations.length + 1;

  return (
    <nav
      aria-label={t("navbar.bottomBar")}
      className="fixed inset-x-0 bottom-0 z-[190] border-t border-border/60 bg-background/95 text-foreground shadow-lg shadow-primary/5 backdrop-blur-xl lg:hidden print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul
        className="mx-auto grid w-full max-w-2xl"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {destinations.map((destination) => {
          const active = isDestinationActive(destination, activePath);
          const label = t(destination.shortLabelKey ?? destination.labelKey);
          const disabled =
            !isOnline &&
            isNavDisabledOffline(destination.id, hasOfflineListenAudio);

          return (
            <li key={destination.id}>
              <Link
                href={destination.href}
                aria-current={active ? "page" : undefined}
                aria-disabled={disabled || undefined}
                title={disabled ? t("offline.needsInternet") : undefined}
                onClick={(event) => {
                  if (disabled) event.preventDefault();
                }}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-1.5 text-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
                  disabled
                    ? "cursor-not-allowed opacity-45"
                    : active
                      ? "text-primary"
                      : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                    active ? "bg-primary/10" : "bg-transparent"
                  }`}
                >
                  <AppIcon icon={destination.icon} className="text-lg" />
                </span>
                <span className="max-w-full text-xs font-medium leading-tight sm:text-xs">
                  {label}
                </span>
              </Link>
            </li>
          );
        })}

        <li>
          <Link
            href={MORE_DESTINATION.href}
            aria-current={moreIsActive ? "page" : undefined}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-1.5 text-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
              moreIsActive
                ? "text-primary"
                : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
            }`}
          >
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                moreIsActive ? "bg-primary/10" : "bg-transparent"
              }`}
            >
              <AppIcon icon={MORE_DESTINATION.icon} className="text-lg" />
            </span>
            <span className="max-w-full text-xs font-medium leading-tight sm:text-xs">
              {t(MORE_DESTINATION.labelKey)}
            </span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
