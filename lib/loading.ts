/** Event used to show the themed app cover before a client navigation. */
export const APP_LOADING_EVENT = "app:loading";

/** Event used when a caller starts or ends an explicit loader hold. */
export const APP_LOADING_HOLD_EVENT = "app:loading-hold";

let holdCount = 0;

export function showAppLoader(): void {
  if (typeof document === "undefined") return;
  document.dispatchEvent(new Event(APP_LOADING_EVENT));
}

export function isAppLoaderHeld(): boolean {
  return holdCount > 0;
}

/**
 * Keep the themed cover on screen until the returned release function runs.
 *
 * Used when a client-side operation (such as seeking to a deep-linked ayah)
 * must finish before the settled page is revealed. The hold is reference
 * counted, so overlapping callers do not hide the cover early.
 */
export function holdAppLoader(): () => void {
  if (typeof document === "undefined") return () => {};

  holdCount += 1;
  document.dispatchEvent(new Event(APP_LOADING_EVENT));
  document.dispatchEvent(new Event(APP_LOADING_HOLD_EVENT));

  let released = false;
  return () => {
    if (released) return;
    released = true;
    holdCount = Math.max(0, holdCount - 1);
    document.dispatchEvent(new Event(APP_LOADING_HOLD_EVENT));
  };
}
