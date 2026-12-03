"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { AppIcon } from "@/components/icons/AppIcon";
import { MuslimLogo } from "@/components/icons/MuslimLogo";
import Link from "@/components/i18n/LocalizedLink";
import { useTranslation } from "@/hooks/general/useTranslation";
import { stripLocaleFromPathname } from "@/lib/i18n";
import {
  NAV_DESTINATION_MAP,
  isDestinationActive,
  type NavDestination,
} from "@/constants/navigation";
import LanguageDropdown from "./LanguageDropdown";
import PaletteDropdown from "./PaletteDropdown";
import ThemeDropdown from "./ThemeDropdown";
import NavMenu from "./NavDropdown";

const readRoutes = [
  NAV_DESTINATION_MAP.read,
  NAV_DESTINATION_MAP.hadith,
  NAV_DESTINATION_MAP.adhkar,
] as const;

const listenRoutes = [
  NAV_DESTINATION_MAP.listen,
  NAV_DESTINATION_MAP.radio,
] as const;

const toolsRoutes = [
  NAV_DESTINATION_MAP.prayer,
  NAV_DESTINATION_MAP.qibla,
  NAV_DESTINATION_MAP.search,
  NAV_DESTINATION_MAP["ayah-image"],
  NAV_DESTINATION_MAP.tasbih,
  NAV_DESTINATION_MAP.sadaqa,
] as const;

const utilityRoutes: readonly NavDestination[] = [
  NAV_DESTINATION_MAP.bookmarks,
  NAV_DESTINATION_MAP.favorites,
  NAV_DESTINATION_MAP["my-sadaqat"],
];

export default function Navbar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const activePath = stripLocaleFromPathname(pathname);
  const [isNavVisible, setIsNavVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY < lastScrollY.current || currentY < 10) {
        setIsNavVisible(true);
      } else {
        setIsNavVisible(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="hidden w-full justify-center lg:flex">
      <nav
        className={`w-full z-50 fixed top-0 left-0 right-0 px-4 py-3
          bg-background sm:bg-background/80 text-foreground sm:backdrop-blur-xl
          shadow-lg shadow-primary/5 border-b border-border/40
          transition-transform duration-300 ease-out
          ${isNavVisible ? "translate-y-0" : "-translate-y-full"}`}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-accent/5" />
        <div className="relative z-10 flex w-full max-w-7xl mx-auto items-center justify-between">
          <Link
            href="/"
            aria-label={t("navbar.home")}
            className="group flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-80"
          >
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <MuslimLogo className="text-xl" />
            </div>
            <span className="hidden md:inline-block text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
              {t("navbar.title")}
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            <NavMenu label={t("navbar.read")} routes={readRoutes} />
            <NavMenu label={t("navbar.listen")} routes={listenRoutes} />
            <NavMenu
              label={t("navbar.tools")}
              routes={toolsRoutes}
              columns={2}
            />
          </div>

          <div className="flex items-center gap-2">
            <ThemeDropdown />
            <PaletteDropdown />
            <LanguageDropdown />

            <div className="hidden h-5 w-px bg-border/60 mx-1 lg:block" />

            {utilityRoutes.map((route) => {
              const active = isDestinationActive(route, activePath);
              return (
                <Link
                  key={route.id}
                  href={route.href}
                  aria-label={t(route.labelKey)}
                  aria-current={active ? "page" : undefined}
                  className={`hidden lg:flex items-center justify-center w-10 h-10 rounded-xl border transition-all duration-200 ${
                    active
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-transparent text-foreground/70 hover:border-border/60 hover:bg-secondary/50 hover:text-primary"
                  }`}
                >
                  <AppIcon icon={route.icon} className="text-base" />
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="hidden h-[64px] w-full lg:block" aria-hidden="true" />
    </div>
  );
}
