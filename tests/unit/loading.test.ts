import { describe, expect, it, vi } from "vitest";
import {
  APP_LOADING_EVENT,
  APP_LOADING_HOLD_EVENT,
  holdAppLoader,
  isAppLoaderHeld,
  showAppLoader,
} from "@/lib/loading";

describe("app loading holds", () => {
  it("counts overlapping holds and releases without underflow", () => {
    const listener = vi.fn();
    document.addEventListener(APP_LOADING_EVENT, listener);
    document.addEventListener(APP_LOADING_HOLD_EVENT, listener);

    const releaseFirst = holdAppLoader();
    expect(isAppLoaderHeld()).toBe(true);

    const releaseSecond = holdAppLoader();
    releaseFirst();
    expect(isAppLoaderHeld()).toBe(true);

    releaseSecond();
    expect(isAppLoaderHeld()).toBe(false);

    // Releasing twice must not underflow the shared hold count.
    releaseSecond();
    expect(isAppLoaderHeld()).toBe(false);

    // Two shows plus a hold-change event for each hold and release.
    expect(listener).toHaveBeenCalledTimes(6);

    document.removeEventListener(APP_LOADING_EVENT, listener);
    document.removeEventListener(APP_LOADING_HOLD_EVENT, listener);
  });

  it("shows the loader without holding it", () => {
    const listener = vi.fn();
    document.addEventListener(APP_LOADING_EVENT, listener);

    showAppLoader();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(isAppLoaderHeld()).toBe(false);

    document.removeEventListener(APP_LOADING_EVENT, listener);
  });
});
