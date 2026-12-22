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
