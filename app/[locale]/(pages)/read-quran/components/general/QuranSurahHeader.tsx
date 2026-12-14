"use client";

import { useEffect, useRef, useState } from "react";

import SurahHeaderIcon from "@/components/icons/SurahHeaderIcon";
import { SurahNameGlyph } from "@/components/quran/SurahNameGlyph";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { useTranslation } from "@/hooks/general/useTranslation";

interface QuranSurahHeaderProps {
  surahNameAr: string;
  surahNumber: number;
  usePrimaryText?: boolean;
  onReadyChange?: (ready: boolean) => void;
  fixedTypography?: boolean;
  showBasmala?: boolean;
}

export default function QuranSurahHeader({
  surahNameAr,
  surahNumber,
  usePrimaryText = false,
  onReadyChange,
  fixedTypography = false,
  showBasmala = true,
}: QuranSurahHeaderProps) {
  const isMobile = useMediaQuery("(max-width: 500px)");
  const { t } = useTranslation();
  const headerContainerRef = useRef<HTMLDivElement>(null);
  const [headerWidth, setHeaderWidth] = useState(0);

  useEffect(() => {
    onReadyChange?.(true);
  }, [onReadyChange]);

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
          Math.max(
            isMobile ? 24 : 36,
            headerWidth * (isMobile ? 0.095 : 0.0875),
          ),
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
        <div className="w-full bg-[hsl(var(--quran-highlight-soft))]">
          <SurahHeaderIcon
            title={t("readQuran.surahAlt", { name: surahNameAr })}
            color="hsl(var(--primary))"
            strokeWidth={4.5}
            showFrame
            className="block h-auto w-full"
          />
        </div>

        <div className="absolute inset-0 flex items-center justify-center">
          <p
            className="leading-none"
            style={{
              color: usePrimaryText
                ? "hsl(var(--primary))"
                : "hsl(var(--foreground))",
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
            color: usePrimaryText
              ? "hsl(var(--primary))"
              : "hsl(var(--foreground))",
          }}
        >
          ﷽
        </p>
      )}
    </div>
  );
}
