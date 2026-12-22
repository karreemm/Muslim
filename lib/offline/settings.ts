export const OPEN_OFFLINE_SETTINGS_EVENT = "app:open-offline-settings";

export function openOfflineSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_OFFLINE_SETTINGS_EVENT));
}
