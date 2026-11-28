import type { CSSProperties } from "react";
import { cn } from "@/components/ui/cn";

type SurahNameGlyphProps = {
  surahNumber: number;
  withPrefix?: boolean;
  className?: string;
  style?: CSSProperties;
};

/**
 * Renders Quran Foundation's surah-name ligature font. The font turns the
 * zero-padded chapter number into the calligraphic Arabic name and the literal
 * word "surah" into the word "سورة".
 */
export function SurahNameGlyph({
  surahNumber,
  withPrefix = false,
  className,
  style,
}: SurahNameGlyphProps) {
  const code = String(surahNumber).padStart(3, "0");

  return (
    <span
      className={cn("surah-name-glyph", className)}
      style={style}
      dir="rtl"
      translate="no"
      aria-hidden="true"
    >
      {withPrefix ? (
        <>
          <span>{code}</span>
          <span>surah</span>
        </>
      ) : (
        code
      )}
    </span>
  );
}
