"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import {
  registerInstalledAppOffline,
  syncOfflineServiceWorkerOnVisit,
} from "@/lib/offline/serviceWorker";

/**
 * Normal browser visitors get no worker/cache. Installed apps (standalone
 * launch, including iOS, or the `appinstalled` event) register the worker and
 * prime the core offline set. Explicit downloads opt in separately.
 */
export function ServiceWorkerRegister() {
  const pathname = usePathname();
  const locale = pathname?.split("/")[1] === "en" ? "en" : "ar";

  useEffect(() => {
    void syncOfflineServiceWorkerOnVisit();
    const handleAppInstalled = () => {
      void registerInstalledAppOffline();
    };
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [locale]);

  return null;
}
