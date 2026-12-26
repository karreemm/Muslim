"use client";

import { IconWifiOff } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import LocalizedLink from "@/components/i18n/LocalizedLink";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";

const OFFLINE_LINKS = [
  { href: "/", labelKey: "navbar.home" },
  { href: "/prayer-times", labelKey: "navbar.prayerTimes" },
  { href: "/qibla", labelKey: "navbar.qibla" },
  { href: "/tasbeeh", labelKey: "navbar.tasbeeh" },
  { href: "/azkar", labelKey: "navbar.azkar" },
  { href: "/names-of-allah", labelKey: "navbar.namesOfAllah" },
  { href: "/search-ayah", labelKey: "navbar.searchAyah" },
  { href: "/saved-ayahs", labelKey: "navbar.savedAyahs" },
  { href: "/favourites", labelKey: "navbar.favourites" },
  { href: "/khatmat", labelKey: "navbar.myKhatmat" },
] as const;

export function OfflineWorksLinks() {
  const { t } = useTranslation();

  return (
    <div className="mt-5 border-t border-border/60 pt-4" data-offline-works="">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {t("offline.worksOffline")}
      </p>
      <nav className="mt-3 flex flex-wrap justify-center gap-2">
        {OFFLINE_LINKS.map((link) => (
          <LocalizedLink
            key={link.href}
            href={link.href}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            {t(link.labelKey)}
          </LocalizedLink>
        ))}
      </nav>
    </div>
  );
}

export function OfflineNotice({
  titleKey = "offline.needsInternetTitle",
  descriptionKey = "offline.needsInternetDescription",
  children,
}: {
  titleKey?: string;
  descriptionKey?: string;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-lg items-center justify-center px-4 py-16">
      <div className="surface-card w-full p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <AppIcon icon={IconWifiOff} className="text-2xl" />
        </div>
        <p className="type-card mt-4">{t(titleKey)}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t(descriptionKey)}
        </p>
        {children}
        <OfflineWorksLinks />
      </div>
    </div>
  );
}

export default function OnlineOnly({ children }: { children: React.ReactNode }) {
  const { isOnline } = useOffline();
  if (!isOnline) return <OfflineNotice />;
  return <>{children}</>;
}
