"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  APP_LOADING_EVENT,
  APP_LOADING_HOLD_EVENT,
  isAppLoaderHeld,
} from "@/lib/loading";
import { LoadingMark } from "@/components/ui/LoadingMark";
import { useTranslation } from "@/hooks/general/useTranslation";

const MIN_VISIBLE_MS = 300;

/**
 * Opaque, themed cover rendered in the static HTML and shown on every document
 * load and before language navigation. React owns its visibility, so a
 * root-layout navigation cannot remove the attribute that keeps it on screen.
 *
 * Callers can also hold the cover open for a slow client-side operation (such
 * as seeking to a deep-linked ayah) and release it once the page has settled.
 */
export default function ThemeLoadingOverlay() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const [visible, setVisible] = useState(true);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [held, setHeld] = useState(() => isAppLoaderHeld());

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.offlineNav === "1") {
      setVisible(false);
      delete root.dataset.offlineNav;
    }
  }, []);

  // A hold always wins, even if a pending hide timer already flipped the
  // auto-visibility state.
  const isVisible = visible || held;

  useEffect(() => {
    const show = () => {
      setShownAt(Date.now());
      setVisible(true);
    };
    const syncHold = () => {
      const nextHeld = isAppLoaderHeld();
      if (nextHeld) setVisible(true);
      setHeld(nextHeld);
    };

    document.addEventListener(APP_LOADING_EVENT, show);
    document.addEventListener(APP_LOADING_HOLD_EVENT, syncHold);
    syncHold();
    return () => {
      document.removeEventListener(APP_LOADING_EVENT, show);
      document.removeEventListener(APP_LOADING_HOLD_EVENT, syncHold);
    };
  }, []);

  useEffect(() => {
    if (!isVisible || held) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (cancelled) return;
      const remaining = Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAt));
      timer = setTimeout(() => {
        if (!cancelled) setVisible(false);
      }, remaining);
    };

    requestAnimationFrame(finish);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isVisible, held, pathname, shownAt]);

  useEffect(() => {
    if (!isVisible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isVisible]);

  return (
    <div
      id="app-loader"
      data-visible={isVisible ? "true" : "false"}
      data-held={held ? "true" : "false"}
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{t("common.loading")}</span>
      <LoadingMark />
    </div>
  );
}
