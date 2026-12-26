"use client";

/** True while the app knows the network is unavailable. */
export function isOfflineNow(): boolean {
  if (typeof window === "undefined") return false;
  return (
    navigator.onLine === false ||
    document.documentElement.dataset.offline === "1"
  );
}

/**
 * Use normal Next client routing while online and a full page load while
 * offline so the service worker can serve the cached route HTML.
 */
export function navigateOfflineAware(
  router: { push: (href: string) => void },
  href: string,
): void {
  if (typeof window !== "undefined" && isOfflineNow()) {
    window.location.assign(href);
    return;
  }
  router.push(href);
}
