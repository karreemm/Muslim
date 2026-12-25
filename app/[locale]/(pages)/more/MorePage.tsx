"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconChevronLeft,
  IconChevronRight,
  IconCloudDownload,
  IconPencil,
  IconSearch,
  IconSettings,
  IconX,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import Link from "@/components/i18n/LocalizedLink";
import { PageShell } from "@/components/ui/PageShell";
import { useLanguage } from "@/context/general/LanguageContext";
import { useBottomNav } from "@/context/navigation/BottomNavContext";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useMediaQuery } from "@/hooks/general/useMediaQuery";
import { localizePath } from "@/lib/i18n";
import { ENABLED_NAV_DESTINATIONS } from "@/constants/navigation";
import { isNavDisabledOffline } from "@/lib/offline/features";
import { BarEditor } from "@/components/layout/navigation/BarEditor";
import {
  SettingsDialog,
  DownloadsDialog,
} from "@/components/layout/navigation/SettingsMenu";

export default function MorePage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { isOnline } = useOffline();
  const { entries: offlineAudioEntries } = useOfflineAudio();
  const hasOfflineListenAudio = offlineAudioEntries.some(
    (entry) => entry.mode === "surah",
  );
  const router = useRouter();
  const { items } = useBottomNav();
  const isArabic = language === "ar";
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const [query, setQuery] = useState("");
  const [wholeWord, setWholeWord] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);

  const inBar = new Set(items);
  const otherDestinations = ENABLED_NAV_DESTINATIONS.filter(
    (destination) => destination.group !== "saved" && !inBar.has(destination.id),
  ).sort((a, b) => {
    if (a.id === "recitation") return -1;
    if (b.id === "recitation") return 1;
    return 0;
  });
  const savedDestinations = ENABLED_NAV_DESTINATIONS.filter(
    (destination) => destination.group === "saved" && !inBar.has(destination.id),
  );

  useEffect(() => {
    if (isDesktop) {
      router.replace(localizePath(language, "/"));
    }
  }, [isDesktop, language, router]);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;

    router.push(
      localizePath(
        language,
        `/search-ayah?q=${encodeURIComponent(term)}&wholeWord=${wholeWord}`,
      ),
    );
  };

  const RowChevron = isArabic ? IconChevronLeft : IconChevronRight;

  if (isDesktop) return null;

  return (
    <PageShell width="content">
      <h1 className="sr-only type-page">{t("navbar.more")}</h1>

      <form onSubmit={handleSearch} className="mb-10">
        <div className="bg-card/80 backdrop-blur-xl rounded-2xl shadow-xl shadow-primary/5 border border-border/50 p-2 transition-all duration-300 hover:border-primary/30 hover:shadow-2xl">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="hidden sm:flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
              <AppIcon icon={IconSearch} className="text-xl" />
            </div>

            <div className="flex-1 w-full relative">
              <input
                type="search"
                name="q"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={t("common.search")}
                placeholder={t("searchAyah.placeholder")}
                className="w-full h-12 px-4 text-lg bg-transparent text-foreground placeholder:text-muted-foreground/60 outline-none border-none"
                dir={isArabic ? "rtl" : "ltr"}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("common.close")}
                  className={`absolute inset-y-0 ${isArabic ? "left-0" : "right-0"} px-4 text-muted-foreground hover:text-foreground transition-colors`}
                >
                  <AppIcon icon={IconX} />
                </button>
              ) : null}
            </div>

            <label className="flex items-center gap-2 cursor-pointer group px-3 py-2 rounded-xl hover:bg-secondary/50 transition-colors shrink-0">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(event) => setWholeWord(event.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-5 h-5 border-2 border-border rounded-md bg-background peer-checked:bg-primary peer-checked:border-primary transition-all duration-200 flex items-center justify-center group-hover:border-primary/50">
                  <svg
                    className={`w-3 h-3 text-primary-foreground transition-all duration-200 ${
                      wholeWord ? "opacity-100 scale-100" : "opacity-0 scale-50"
                    }`}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="3"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
              </div>
              <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">
                {t("searchAyah.exactPhrase")}
              </span>
            </label>

            <button
              type="submit"
              disabled={!query.trim()}
              className="w-full sm:w-auto px-8 py-3 rounded-xl bg-primary text-primary-foreground font-bold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none active:translate-y-0 shrink-0"
            >
              {t("searchAyah.searchButton")}
            </button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-3 gap-3">
        {otherDestinations.map((destination) => {
          const disabled =
            !isOnline && isNavDisabledOffline(destination.id, hasOfflineListenAudio);
          return (
            <Link
              key={destination.id}
              href={destination.href}
              onClick={(event) => {
                if (disabled) event.preventDefault();
              }}
              aria-disabled={disabled || undefined}
              title={disabled ? t("offline.needsInternet") : undefined}
              className={`surface-card group flex min-h-[96px] flex-col items-center justify-center gap-2 p-3 text-center transition-all ${
                disabled
                  ? "cursor-not-allowed opacity-45"
                  : "hover:-translate-y-0.5 hover:border-primary/30 hover:text-primary"
              } ${destination.fullWidth ? "col-span-3" : ""}`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <AppIcon
                  icon={destination.icon}
                  stroke={destination.id === "recitation" ? 1.75 : undefined}
                  className="text-lg"
                />
              </span>
              <span className="text-xs font-semibold leading-tight text-foreground group-hover:text-primary sm:text-sm">
                {t(destination.labelKey)}
              </span>
            </Link>
          );
        })}
      </div>

      {savedDestinations.length > 0 ? (
        <>
          <div className="my-6 h-px w-full bg-border/60" role="separator" />
          <div className="grid grid-cols-3 gap-3">
            {savedDestinations.map((destination) => {
              const disabled =
                !isOnline && isNavDisabledOffline(destination.id, hasOfflineListenAudio);
              return (
                <Link
                  key={destination.id}
                  href={destination.href}
                  onClick={(event) => {
                    if (disabled) event.preventDefault();
                  }}
                  aria-disabled={disabled || undefined}
                  title={disabled ? t("offline.needsInternet") : undefined}
                  className={`surface-card group flex min-h-[96px] flex-col items-center justify-center gap-2 p-3 text-center transition-all ${
                    disabled
                      ? "cursor-not-allowed opacity-45"
                      : "hover:-translate-y-0.5 hover:border-primary/30 hover:text-primary"
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <AppIcon icon={destination.icon} className="text-lg" />
                  </span>
                  <span className="text-xs font-semibold leading-tight text-foreground group-hover:text-primary sm:text-sm">
                    {t(destination.labelKey)}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      ) : null}

      <div className="surface-card mt-10 divide-y divide-border/60 overflow-hidden">
        <button
          type="button"
          onClick={() => setEditorOpen(true)}
          className="flex w-full items-center gap-3 px-4 py-4 text-start transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <AppIcon icon={IconPencil} className="text-base" />
          </span>
          <span className="flex-1 text-sm font-medium text-foreground">
            {t("navbar.editBottomBar")}
          </span>
          <AppIcon icon={RowChevron} className="text-base text-muted-foreground" />
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex w-full items-center gap-3 px-4 py-4 text-start transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <AppIcon icon={IconSettings} className="text-base" />
          </span>
          <span className="flex-1 text-sm font-medium text-foreground">
            {t("common.settings")}
          </span>
          <AppIcon icon={RowChevron} className="text-base text-muted-foreground" />
        </button>

        <button
          type="button"
          onClick={() => {
            setSettingsOpen(false);
            setDownloadsOpen(true);
          }}
          className="flex w-full items-center gap-3 px-4 py-4 text-start transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <AppIcon icon={IconCloudDownload} className="text-base" />
          </span>
          <span className="flex-1 text-sm font-medium text-foreground">
            {t("offline.tabDownloads")}
          </span>
          <AppIcon icon={RowChevron} className="text-base text-muted-foreground" />
        </button>
      </div>

      <BarEditor open={editorOpen} onClose={() => setEditorOpen(false)} />

      <div className="surface-card mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-4 text-sm font-medium text-muted-foreground">
        <Link href="/about" className="transition-colors hover:text-primary">
          {t("footer.about")}
        </Link>
        <Link href="/sources" className="transition-colors hover:text-primary">
          {t("footer.sources")}
        </Link>
        <Link href="/privacy" className="transition-colors hover:text-primary">
          {t("footer.privacy")}
        </Link>
        <a
          href="mailto:contact@muslim-app.com"
          className="transition-colors hover:text-primary"
        >
          {t("footer.contact")}
        </a>
      </div>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <DownloadsDialog open={downloadsOpen} onClose={() => setDownloadsOpen(false)} />
    </PageShell>
  );
}
