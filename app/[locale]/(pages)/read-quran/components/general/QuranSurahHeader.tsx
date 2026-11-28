"use client";

import { useEffect, useRef, useState } from "react";
import NextImage from "next/image";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import { useHeaderColor } from "@/hooks/general/useHeaderColor";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { useTranslation } from "@/hooks/general/useTranslation";

interface QuranSurahHeaderProps {
  surahNameAr: string;
  surahNumber: number;
  colorScopeElement?: HTMLElement | null;
  usePrimaryText?: boolean;
  onReadyChange?: (ready: boolean) => void;
  fallbackDelayMs?: number;
  requireColoredReady?: boolean;
  fixedTypography?: boolean;
  showBasmala?: boolean;
}

export default function QuranSurahHeader({
  surahNameAr,
  surahNumber,
  colorScopeElement,
  usePrimaryText = false,
  onReadyChange,
  fallbackDelayMs = 5000,
  requireColoredReady = false,
  fixedTypography = false,
  showBasmala = true,
}: QuranSurahHeaderProps) {
  const isMobile = useMediaQuery("(max-width: 500px)");
  const { t } = useTranslation();
  const headerContainerRef = useRef<HTMLDivElement>(null);
  const [headerWidth, setHeaderWidth] = useState(0);
  const [displayColoredSrc, setDisplayColoredSrc] = useState<string | null>(null);
  const [useFallbackHeader, setUseFallbackHeader] = useState(false);
  const [isResolvingHeader, setIsResolvingHeader] = useState(true);

  const coloredSrc = useHeaderColor(
    "/images/surah-header.webp",
    {
      strokeVar: "--primary",
      bgVar: "--quran-highlight-soft",
      strokeDarken: 0.7,
    },
    colorScopeElement,
  );

  const shouldUseColored = !!displayColoredSrc;

  useEffect(() => {
    onReadyChange?.(requireColoredReady ? !!displayColoredSrc : !isResolvingHeader);
  }, [displayColoredSrc, isResolvingHeader, onReadyChange, requireColoredReady]);

  useEffect(() => {
    if (!coloredSrc) return;

    let active = true;
    const preload = new Image();
    preload.src = coloredSrc;

    preload.onload = () => {
      if (!active) return;
      setDisplayColoredSrc(coloredSrc);
      setUseFallbackHeader(false);
      setIsResolvingHeader(false);
    };

    preload.onerror = () => {
      if (!active) return;
      setUseFallbackHeader(true);
      setIsResolvingHeader(false);
    };

    return () => {
      active = false;
    };
  }, [coloredSrc]);

  useEffect(() => {
    setIsResolvingHeader(true);
    setUseFallbackHeader(false);
    setDisplayColoredSrc(null);
  }, [surahNumber]);

  useEffect(() => {
    if (displayColoredSrc || useFallbackHeader) {
      setIsResolvingHeader(false);
      return;
    }

    const fallbackTimer = window.setTimeout(() => {
      setUseFallbackHeader(true);
      setIsResolvingHeader(false);
    }, fallbackDelayMs);

    return () => window.clearTimeout(fallbackTimer);
  }, [displayColoredSrc, fallbackDelayMs, useFallbackHeader]);

  useEffect(() => {
    const element = headerContainerRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setHeaderWidth(entry.contentRect.width);
      }
    });

    observer.observe(element);
    setHeaderWidth(element.getBoundingClientRect().width);

    return () => observer.disconnect();
  }, []);

  const titleFontSize = fixedTypography
    ? 70
    : headerWidth > 0
      ? Math.min(
          isMobile ? 36 : 70,
          Math.max(isMobile ? 24 : 36, headerWidth * (isMobile ? 0.095 : 0.0875)),
        )
      : 36;

  const basmalaFontSize = fixedTypography
    ? 44
    : headerWidth > 0
      ? Math.min(
          isMobile ? 28 : 44,
          Math.max(isMobile ? 14 : 20, headerWidth * (isMobile ? 0.06 : 0.055)),
        )
      : 24;

  return (
    <div className="w-full flex flex-col items-center" dir="rtl">
      <div ref={headerContainerRef} className="relative w-full">
        {!isResolvingHeader && (
          <NextImage
            src="/images/surah-header.webp"
            alt={t("readQuran.surahAlt", { name: surahNameAr })}
            width={2012}
            height={291}
            sizes="(max-width: 768px) 100vw, 900px"
            className={`w-full h-auto block ${
              useFallbackHeader ? "opacity-100" : "opacity-0"
            }`}
            draggable={false}
          />
        )}

        {isResolvingHeader && (
          <div className="w-full animate-pulse">
            <div className="w-full h-14 bg-muted rounded" />
          </div>
        )}

        {shouldUseColored && (
          <div
            key={displayColoredSrc}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full bg-no-repeat"
            style={{
              backgroundImage: `url(${displayColoredSrc})`,
              backgroundSize: "100% 100%",
            }}
          />
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <p
            className="leading-none"
            style={{
              color: usePrimaryText ? "hsl(var(--primary))" : "hsl(var(--foreground))",
              fontSize: `${titleFontSize}px`,
              transform: "translateY(-0.1em)",
            }}
          >
            <SurahNameGlyph surahNumber={surahNumber} withPrefix />
          </p>
        </div>
      </div>

      {showBasmala && (
        <p
          className="mt-2 text-center"
          style={{
            fontSize: `${basmalaFontSize}px`,
            fontFamily: "var(--font-amiri-quran), 'Amiri Quran', serif",
            color: usePrimaryText ? "hsl(var(--primary))" : "hsl(var(--foreground))",
          }}
        >
          ﷽
        </p>
      )}
    </div>
  );
}
