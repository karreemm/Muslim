"use client";

import { useEffect, useRef, useState } from "react";

import { useMediaQuery } from "./useMediaQuery";

export const MAIN_NAVBAR_HEIGHT = 64;

export function useMainNavbarVisibility() {
  const [isMainNavbarVisible, setIsMainNavbarVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const syncVisibility = () => {
      const currentY = window.scrollY;
      setIsMainNavbarVisible(currentY < 10);
      lastScrollY.current = currentY;
    };
    const handleScroll = () => {
      const currentY = window.scrollY;

      if (currentY < lastScrollY.current || currentY < 10) {
        setIsMainNavbarVisible(true);
      } else {
        setIsMainNavbarVisible(false);
      }

      lastScrollY.current = currentY;
    };

    // A scroll can happen before hydration attaches the listener.
    syncVisibility();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return isMainNavbarVisible;
}

export function useMainNavbarOffset() {
  const isMainNavbarVisible = useMainNavbarVisibility();
  // The top navbar is desktop-only now. Secondary sticky bars must sit flush
  // against the viewport on mobile instead of reserving the old 64px header.
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  return isDesktop && isMainNavbarVisible ? MAIN_NAVBAR_HEIGHT : 0;
}
