"use client";

import { OfflineNotice } from "@/components/offline/OnlineOnly";
import { useOffline } from "@/context/features/OfflineContext";
import { useOfflineAudio } from "@/context/features/OfflineAudioContext";

/**
 * Listening works offline only when at least one full-surah recitation has
 * been downloaded. Otherwise show an offline notice with links to working
 * sections.
 */
export default function ListenOfflineGate({ children }: { children: React.ReactNode }) {
  const { isOnline } = useOffline();
  const { entries, entriesLoaded } = useOfflineAudio();

  if (isOnline) return <>{children}</>;
  if (!entriesLoaded) return null;
  if (!entries.some((entry) => entry.mode === "surah")) {
    return <OfflineNotice />;
  }
  return <>{children}</>;
}
