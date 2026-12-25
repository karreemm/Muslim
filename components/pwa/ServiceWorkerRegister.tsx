"use client";

import { useEffect } from "react";

import { syncOfflineServiceWorkerOnVisit } from "@/lib/offline/serviceWorker";

/**
 * The service worker is registered only after an explicit offline action
 * (see lib/offline/serviceWorker.ts). On a normal visit this only checks for
 * legacy auto-registered workers and removes them unless offline mode was
 * explicitly enabled or offline downloads already exist.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    void syncOfflineServiceWorkerOnVisit();
  }, []);

  return null;
}
