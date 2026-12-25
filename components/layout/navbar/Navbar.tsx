"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { AppIcon } from "@/components/icons/AppIcon";
import { MuslimLogo } from "@/components/icons/MuslimLogo";
import Link from "@/components/i18n/LocalizedLink";
import { useTranslation } from "@/hooks/general/useTranslation";
import { NAV_DESTINATION_MAP } from "@/constants/navigation";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";
import { IconCloudDownload, IconSettings } from "@tabler/icons-react";
import type { SettingsTab } from "@/components/layout/navigation/SettingsContent";
import { OPEN_OFFLINE_SETTINGS_EVENT } from "@/lib/offline/settings";
import KhatmaMenu from "./KhatmaMenu";
import NavMenu from "./NavDropdown";

const SettingsDialog = dynamic(
  () =>
    import("@/components/layout/navigation/SettingsMenu").then(
      (module) => module.SettingsDialog,
    ),
  { ssr: false },
);

const DownloadsDialog = dynamic(
  () =>
    import("@/components/layout/navigation/SettingsMenu").then(
      (module) => module.DownloadsDialog,
    ),
  { ssr: false },
);

const readRoutes = [
  NAV_DESTINATION_MAP.read,
  NAV_DESTINATION_MAP["names-of-allah"],
  NAV_DESTINATION_MAP.hadith,
  NAV_DESTINATION_MAP["read-tafsir"],
  NAV_DESTINATION_MAP.adhkar,
] as const;

const listenRoutes = [NAV_DESTINATION_MAP.listen, NAV_DESTINATION_MAP.radio] as const;

const toolsRoutes = [
  ...(RECITATION_ENABLED ? [NAV_DESTINATION_MAP.recitation] : []),
  NAV_DESTINATION_MAP.prayer,
  NAV_DESTINATION_MAP.qibla,
  NAV_DESTINATION_MAP.search,
  NAV_DESTINATION_MAP["ayah-image"],
  NAV_DESTINATION_MAP.tasbih,
  NAV_DESTINATION_MAP.sadaqa,
] as const;

const savedRoutes = [
  NAV_DESTINATION_MAP.khatmat,
  ...(RECITATION_ENABLED ? [NAV_DESTINATION_MAP["recitation-history"]] : []),
  NAV_DESTINATION_MAP.bookmarks,
  NAV_DESTINATION_MAP["my-tafsir"],
  NAV_DESTINATION_MAP.favorites,
  NAV_DESTINATION_MAP["my-sadaqat"],
] as const;

export default function Navbar() {
  const { t } = useTranslation();
  const [isNavVisible, setIsNavVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [settingsMounted, setSettingsMounted] = useState(false);
  const [downloadsMounted, setDownloadsMounted] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
  const lastScrollY = useRef(0);

  useEffect(() => {
    const syncVisibility = () => {
      const currentY = window.scrollY;
      setIsNavVisible(currentY < 10);
      lastScrollY.current = currentY;
    };
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY < lastScrollY.current || currentY < 10) {
        setIsNavVisible(true);
      } else {
        setIsNavVisible(false);
      }
      lastScrollY.current = currentY;
    };

    // A scroll can happen before hydration attaches the listener.
    syncVisibility();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const openOffline = () => {
      setSettingsOpen(false);
      setDownloadsMounted(true);
      setDownloadsOpen(true);
    };
    window.addEventListener(OPEN_OFFLINE_SETTINGS_EVENT, openOffline);
    return () => window.removeEventListener(OPEN_OFFLINE_SETTINGS_EVENT, openOffline);
  }, []);

  return (
    <>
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
              className="group flex items-center transition-opacity hover:opacity-80"
            >
              <MuslimLogo size={34} />
            </Link>

            <div className="hidden lg:flex items-center gap-1">
              <NavMenu label={t("navbar.read")} routes={readRoutes} />
              <NavMenu label={t("navbar.listen")} routes={listenRoutes} />
              <NavMenu label={t("navbar.tools")} routes={toolsRoutes} columns={2} />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSettingsTab("profile");
                  setSettingsMounted(true);
                  setSettingsOpen(true);
                }}
                aria-label={t("common.settings")}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-foreground/70 transition-all duration-200 hover:border-border/60 hover:bg-secondary/50 hover:text-primary"
              >
                <AppIcon icon={IconSettings} className="text-xl" />
              </button>

              <div className="h-5 w-px bg-border/60" aria-hidden="true" />

              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  setDownloadsMounted(true);
                  setDownloadsOpen(true);
                }}
                aria-label={t("offline.tabDownloads")}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-foreground/70 transition-all duration-200 hover:border-border/60 hover:bg-secondary/50 hover:text-primary"
              >
                <AppIcon icon={IconCloudDownload} className="text-xl" />
              </button>

              <div className="h-5 w-px bg-border/60" aria-hidden="true" />

              <KhatmaMenu routes={savedRoutes} />
            </div>
          </div>
        </nav>

        <div className="hidden h-[64px] w-full lg:block" aria-hidden="true" />
      </div>

      {settingsMounted ? (
        <SettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          initialTab={settingsTab}
        />
      ) : null}

      {downloadsMounted ? (
        <DownloadsDialog open={downloadsOpen} onClose={() => setDownloadsOpen(false)} />
      ) : null}
    </>
  );
}
