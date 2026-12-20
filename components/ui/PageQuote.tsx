"use client";

import { quranPageFontPath } from "@/lib/quranLayout/config";
import { useQuranPageFont } from "@/hooks/readQuran/useQuranPageFont";
import type { RouteQuote } from "@/constants/routeQuotes";
import { cn } from "./cn";

export type PageQuoteData = Pick<RouteQuote, "text" | "codeV2" | "page">;

export type PageQuoteProps = {
  quote: PageQuoteData;
  className?: string;
};

const bracket = "select-none text-2xl sm:text-3xl lg:text-4xl text-primary/70";
const bracketFont = "var(--font-amiri-quran), 'Amiri Quran', serif";

export function PageQuote({ quote, className }: PageQuoteProps) {
  const { fontReady, fontLoadTried, pageFontName } = useQuranPageFont(quote.page);
  const pageFont = fontReady && pageFontName ? `'${pageFontName}'` : null;
  const showFallback = !pageFont && fontLoadTried;

  const [firstWord = "", ...restWords] = quote.codeV2;
  const lastWord = restWords.length ? restWords[restWords.length - 1] : null;
  const middleWords = lastWord ? restWords.slice(0, -1) : [];

  return (
    <figure className={cn("mx-auto mb-8 w-full", className)} dir="rtl">
      {/* Start the page font download with the HTML, not after hydration. */}
      <link
        rel="preload"
        as="font"
        type="font/woff2"
        href={quranPageFontPath(quote.page)}
        crossOrigin="anonymous"
      />
      <blockquote
        className={cn(
          "quran-text text-center text-xl text-foreground sm:text-2xl lg:text-3xl",
          !pageFont && !showFallback && "invisible",
        )}
        style={pageFont ? { fontFamily: pageFont } : undefined}
      >
        {pageFont ? (
          lastWord ? (
            <>
              <span aria-hidden className="whitespace-nowrap">
                <span className={bracket} style={{ fontFamily: bracketFont }}>
                  ﴿&nbsp;
                </span>
                <span className="inline-block">{firstWord}</span>
              </span>
              <wbr />
              {middleWords.map((word, index) => (
                <span key={index}>
                  <span className="inline-block">{word}</span>
                  <wbr />
                </span>
              ))}
              <span aria-hidden className="whitespace-nowrap">
                <span className="inline-block">{lastWord}</span>
                <span className={bracket} style={{ fontFamily: bracketFont }}>
                  &nbsp;﴾
                </span>
              </span>
            </>
          ) : (
            <span aria-hidden className="whitespace-nowrap">
              <span className={bracket} style={{ fontFamily: bracketFont }}>
                ﴿&nbsp;
              </span>
              <span className="inline-block">{firstWord}</span>
              <span className={bracket} style={{ fontFamily: bracketFont }}>
                &nbsp;﴾
              </span>
            </span>
          )
        ) : (
          <>
            <span aria-hidden className={bracket} style={{ fontFamily: bracketFont }}>
              ﴿&nbsp;
            </span>
            {quote.text}
            <span aria-hidden className={bracket} style={{ fontFamily: bracketFont }}>
              &nbsp;﴾
            </span>
          </>
        )}
      </blockquote>
      <span className="sr-only">{quote.text}</span>
    </figure>
  );
}
