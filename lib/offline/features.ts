const ONLINE_ONLY_NAV_IDS = new Set<string>([
  "read-tafsir",
  "listen",
  "radio",
  "hadith",
  "sadaqa",
  "my-sadaqat",
]);

export function isOnlineOnlyNavId(id: string): boolean {
  return ONLINE_ONLY_NAV_IDS.has(id);
}

/** Offline nav gating; Listen Quran stays reachable when audio is saved. */
export function isNavDisabledOffline(
  id: string,
  hasOfflineListenAudio: boolean,
): boolean {
  if (id === "listen") return !hasOfflineListenAudio;
  return isOnlineOnlyNavId(id);
}
