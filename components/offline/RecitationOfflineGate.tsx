"use client";

import { useEffect, useState } from "react";

import { OfflineNotice } from "@/components/offline/OnlineOnly";
import { useOffline } from "@/context/features/OfflineContext";
import { checkRecitationOfflineReady } from "@/lib/recitation/offline";

/**
 * Recitation inference runs on-device. When offline, only block the page if
 * its model, runtime, and Quran layout data have not been downloaded yet.
 */
export default function RecitationOfflineGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isOnline, quranDownloaded } = useOffline();
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void checkRecitationOfflineReady()
      .then((value) => {
        if (!cancelled) setReady(value);
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline, quranDownloaded]);

  if (isOnline) return <>{children}</>;
  if (ready === null) return null;
  if (!ready) {
    return (
      <OfflineNotice
        titleKey="offline.recitationRequiredTitle"
        descriptionKey="offline.recitationRequiredDescription"
      />
    );
  }
  return <>{children}</>;
}
