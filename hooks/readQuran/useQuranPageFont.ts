"use client";

import { useState, useEffect } from "react";
import { quranPageFontPath } from "@/lib/quranLayout/config";

export const useQuranPageFont = (pageNumber: number | undefined) => {
  const [fontReady, setFontReady] = useState(false);
  const [fontLoadTried, setFontLoadTried] = useState(false);
  const [fontReadyPage, setFontReadyPage] = useState<number | null>(null);
  const [fontTriedPage, setFontTriedPage] = useState<number | null>(null);

  const pageFontName = pageNumber ? `p${pageNumber}-font` : null;

  useEffect(() => {
    if (!pageNumber) {
      setFontReady(true);
      setFontLoadTried(true);
      setFontReadyPage(null);
      setFontTriedPage(null);
      return;
    }

    let isMounted = true;
    setFontReady(false);
    setFontLoadTried(false);
    setFontReadyPage(null);
    setFontTriedPage(null);

    const fontName = `p${pageNumber}-font`;
    const fontUrl = quranPageFontPath(pageNumber);
    const styleId = `quran-font-${pageNumber}`;

    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.innerHTML = `@font-face { font-family: '${fontName}'; src: url('${fontUrl}') format('woff2'); font-display: swap; }`;
      document.head.appendChild(style);
    }

    document.fonts
      .load(`1em ${fontName}`)
      .then((loadedFonts) => {
        if (!isMounted) return;

        const isLoaded =
          loadedFonts.length > 0 || document.fonts.check(`1em ${fontName}`);
        setFontReady(isLoaded);
        setFontLoadTried(true);
        setFontReadyPage(isLoaded ? pageNumber : null);
        setFontTriedPage(pageNumber);
      })
      .catch(() => {
        if (!isMounted) return;

        setFontReady(false);
        setFontLoadTried(true);
        setFontReadyPage(null);
        setFontTriedPage(pageNumber);
      });

    return () => {
      isMounted = false;
    };
  }, [pageNumber]);

  const fontReadyForPage =
    pageNumber === undefined ? true : fontReady && fontReadyPage === pageNumber;
  const fontTriedForPage =
    pageNumber === undefined ? true : fontLoadTried && fontTriedPage === pageNumber;

  return {
    fontReady,
    fontLoadTried,
    fontReadyPage,
    fontTriedPage,
    fontReadyForPage,
    fontTriedForPage,
    pageFontName,
  };
};

export function prefetchQuranPageFont(pageNumber: number | undefined) {
  if (!pageNumber || typeof window === "undefined") return null;

  // A mounted page injects its own @font-face style and calls
  // document.fonts.load, so prefetching again would race a second request for
  // the same file.
  if (document.getElementById(`quran-font-${pageNumber}`)) return null;

  const attribute = `data-quran-font-prefetch-${pageNumber}`;
  if (document.head.querySelector(`link[${attribute}]`)) return null;

  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = "font";
  link.type = "font/woff2";
  link.href = quranPageFontPath(pageNumber);
  link.crossOrigin = "anonymous";
  link.setAttribute(attribute, "");
  document.head.appendChild(link);
  return link;
}

export const useQuranFontPrefetch = (pageNumber: number | undefined) => {
  useEffect(() => {
    if (!pageNumber || typeof window === "undefined") return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let link: HTMLLinkElement | null = null;

    const addPrefetch = () => {
      link = prefetchQuranPageFont(pageNumber);
    };

    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(addPrefetch, { timeout: 1500 });
      return () => window.cancelIdleCallback(idleId);
    }

    timeoutId = setTimeout(addPrefetch, 250);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      link?.remove();
    };
  }, [pageNumber]);
};
