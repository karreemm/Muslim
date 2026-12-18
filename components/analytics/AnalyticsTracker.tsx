"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { initPwaTracking, trackPageView } from "@/lib/analytics/client";

export function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => initPwaTracking(), []);

  return null;
}
