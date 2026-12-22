"use client";

import { IconWifiOff } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useOffline } from "@/context/features/OfflineContext";
import { useTranslation } from "@/hooks/general/useTranslation";

export function OfflineNotice({
  titleKey = "offline.needsInternetTitle",
  descriptionKey = "offline.needsInternetDescription",
}: {
  titleKey?: string;
  descriptionKey?: string;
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
      </div>
    </div>
  );
}

export default function OnlineOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isOnline } = useOffline();
  if (!isOnline) return <OfflineNotice />;
  return <>{children}</>;
}
