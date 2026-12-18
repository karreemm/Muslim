"use client";

import { Fragment, useEffect, useState } from "react";
import { QuranBasmalaLine } from "@/components/quran/QuranBasmalaLine";
import { cn } from "@/components/ui/cn";
import { surahNames } from "@/constants/quranData";
import { quranPageFontPath } from "@/lib/quranLayout/config";
import type {
  AzkarQuranPageBlock,
  AzkarQuranToken,
  AzkarSegment,
} from "@/lib/services/azkar/GetAzkar";
import { toArabicNumber } from "@/utils/helpers";
import ZekrCounter from "./ZekrCounter";

// Same ornate Quran bracket glyphs used by PageQuote, aligned with the
// mushaf font baseline and hung outside the text flow so they never shift
// line justification or the centering of the final ayah line.
const bracketClass =
  "pointer-events-none absolute top-1/2 inline-flex h-[1em] w-[1em] shrink-0 select-none items-center justify-center leading-none text-primary/70";
const bracketBaseStyle = {
  fontFamily: "var(--font-amiri-quran), 'Amiri Quran', serif",
  fontSize: "1.5em",
  lineHeight: 1,
  transform: "translateY(calc(-50% - 0.24em))",
};
const openingBracketStyle = {
  ...bracketBaseStyle,
  left: "calc(100% - 0.1em)",
};
const closingBracketStyle = {
  ...bracketBaseStyle,
  right: "calc(100% - 0.1em)",
};

function formatNumber(value: number, isArabic: boolean) {
  return isArabic ? toArabicNumber(value) : String(value);
}

function useQuranPageFonts(pages: number[]) {
  const pagesKey = pages.join(",");
  const [loadedPages, setLoadedPages] = useState<Set<number>>(new Set());
  const [tried, setTried] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoadedPages(new Set());
    setTried(false);
    const uniquePages = Array.from(
      new Set(
        pagesKey
          ? pagesKey
              .split(",")
              .map((value) => Number(value))
              .filter((value) => Number.isFinite(value))
          : [],
      ),
    );

    const loadFonts = async () => {
      const loaded = new Set<number>();
      await Promise.all(
        uniquePages.map(async (page) => {
          const fontName = `p${page}-font`;
          const styleId = `quran-font-${page}`;
          if (!document.getElementById(styleId)) {
            const style = document.createElement("style");
            style.id = styleId;
            style.innerHTML = `@font-face { font-family: '${fontName}'; src: url('${quranPageFontPath(page)}') format('woff2'); font-display: swap; }`;
            document.head.appendChild(style);
          }
          try {
            const loadedFonts = await document.fonts.load(`1em ${fontName}`);
            if (
              loadedFonts.length > 0 ||
              document.fonts.check(`1em ${fontName}`)
            ) {
              loaded.add(page);
            }
          } catch {
            // The caller falls back to plain Quran text if a page font fails.
          }
        }),
      );
      if (!mounted) return;
      setLoadedPages(loaded);
      setTried(true);
    };

    void loadFonts();
    return () => {
      mounted = false;
    };
  }, [pagesKey]);

  const allReady =
    pages.length === 0 ? true : pages.every((page) => loadedPages.has(page));

  return { loadedPages, tried, allReady };
}

function groupQuranTokens(
  blocks: AzkarQuranPageBlock[],
): Array<Array<AzkarQuranToken & { page: number }>> {
  const tokens = blocks.flatMap((block) =>
    block.tokens.map((token) => ({ ...token, page: block.page })),
  );
  const groups: Array<Array<AzkarQuranToken & { page: number }>> = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (token.kind === "word" && next?.kind === "ayah-end") {
      groups.push([token, next]);
      i += 1;
    } else {
      groups.push([token]);
    }
  }

  return groups;
}

function MushafPassage({
  blocks,
  fallbackText,
}: {
  blocks: AzkarQuranPageBlock[];
  fallbackText: string;
}) {
  const pages = blocks.map((block) => block.page);
  const { loadedPages, tried, allReady } = useQuranPageFonts(pages);
  const showFallback = tried && !allReady;
  const shouldHide = !allReady && !showFallback;
  const groups = groupQuranTokens(blocks);

  return (
    <>
      {pages.map((page) => (
        <link
          key={page}
          rel="preload"
          as="font"
          type="font/woff2"
          href={quranPageFontPath(page)}
          crossOrigin="anonymous"
        />
      ))}
      <p
        dir="rtl"
        data-quran-passage=""
        className={cn(
          "quran-text w-full text-xl text-foreground md:text-2xl",
          shouldHide && "invisible",
        )}
        style={{
          textAlign: "justify",
          textAlignLast: "center",
          lineHeight: 2,
          paddingInline: "1.2em",
        }}
      >
        {allReady ? (
          groups.map((group, groupIndex) => {
            const isFirst = groupIndex === 0;
            const isLast = groupIndex === groups.length - 1;
            return (
              <Fragment key={groupIndex}>
                {groupIndex > 0 ? " " : null}
                <span className="relative inline-block whitespace-nowrap align-baseline">
                  {isFirst ? (
                    <span
                      aria-hidden
                      className={bracketClass}
                      style={openingBracketStyle}
                    >
                      ﴿&nbsp;
                    </span>
                  ) : null}
                  {group.map((token, tokenIndex) => (
                    <span
                      key={tokenIndex}
                      data-quran-token={token.kind}
                      className={cn(
                        "inline-block",
                        token.kind === "ayah-end"
                          ? "align-middle"
                          : "align-baseline",
                      )}
                      style={{
                        fontFamily: loadedPages.has(token.page)
                          ? `'p${token.page}-font'`
                          : undefined,
                        ...(token.kind === "ayah-end"
                          ? { marginInlineStart: "0.12em" }
                          : {}),
                      }}
                    >
                      {token.codeV2}
                    </span>
                  ))}
                  {isLast ? (
                    <span
                      aria-hidden
                      className={bracketClass}
                      style={closingBracketStyle}
                    >
                      &nbsp;﴾
                    </span>
                  ) : null}
                </span>
              </Fragment>
            );
          })
        ) : (
          fallbackText
        )}
      </p>
      <span className="sr-only">{fallbackText}</span>
    </>
  );
}

const COUNTER_CATEGORY_IDS = new Set([
  "25", // الأذكار بعد السلام من الصلاة
  "15", // أذكار الآذان
  "33", // الذكر عقب السلام من الوتر
  "9", // الذكر بعد الفراغ من الوضوء
  "24", // الدعاء بعد التشهد الأخير قبل السلام
  "16", // دعاء الاستفتاح
  "26", // دعاء صلاة الاستخارة
  "27", // أذكار الصباح والمساء
  "28", // أذكار النوم
  "1", // أذكار الاستيقاظ من النوم
  "tasabih", // تسابيح
  "129", // الاستغفار والتوبة
]);

function segmentHasCounter(segment: AzkarSegment) {
  return (
    segment.recite &&
    (segment.type === "zekr" ||
      segment.type === "quran" ||
      segment.type === "variant")
  );
}

function SegmentFooter({
  segment,
  isArabic,
  categoryId,
  itemNumber,
  countersEnabled,
  forceCounter = false,
  fallbackTotalCount = 1,
}: {
  segment: AzkarSegment;
  isArabic: boolean;
  categoryId: string;
  itemNumber: number;
  countersEnabled: boolean;
  forceCounter?: boolean;
  fallbackTotalCount?: number;
}) {
  const repeat = segment.repeat && segment.repeat > 1 ? segment.repeat : 0;
  const showCounter = countersEnabled && (forceCounter || segmentHasCounter(segment));
  if (!showCounter) return null;
  const totalCount = repeat || (forceCounter ? Math.max(1, fallbackTotalCount) : 1);

  return (
    <div
      data-segment-meta={segment.type}
      className="mt-1 flex flex-wrap items-center justify-center gap-2"
    >
      <ZekrCounter
        categoryId={categoryId}
        number={`${itemNumber}:${segment.id}`}
        totalCount={totalCount}
      />
    </div>
  );
}

function QuranSegment({
  segment,
  isArabic,
  categoryId,
  itemNumber,
  countersEnabled,
}: {
  segment: AzkarSegment;
  isArabic: boolean;
  categoryId: string;
  itemNumber: number;
  countersEnabled: boolean;
}) {
  const [quranLang, setQuranLang] = useState<"ar" | "en">("ar");
  const contentIsArabic = isArabic || quranLang === "ar";
  const surah = surahNames.find((item) => item.number === segment.surah);
  const surahName = surah ? (isArabic ? surah.ar : surah.en) : "";
  const format = (value: number) => formatNumber(value, isArabic);
  const referenceLabel =
    segment.surah && segment.ayahStart && surahName
      ? segment.ayahEnd && segment.ayahEnd !== segment.ayahStart
        ? isArabic
          ? `سورة ${surahName} | الآيات ${format(segment.ayahStart)}–${format(segment.ayahEnd)}`
          : `Surah ${surahName} | Ayat ${segment.ayahStart}–${segment.ayahEnd}`
        : isArabic
          ? `سورة ${surahName} | الآية ${format(segment.ayahStart)}`
          : `Surah ${surahName} | Ayah ${segment.ayahStart}`
      : "";

  const blocks: AzkarQuranPageBlock[] = contentIsArabic
    ? segment.pageBlocks && segment.pageBlocks.length > 0
      ? segment.pageBlocks
      : []
    : [];
  const fallbackText = segment.ar?.trim()
    ? segment.ar
    : segment.ayahs.join(" ");

  return (
    <div
      data-segment-type="quran"
      className="flex w-full flex-col items-center gap-2"
    >
      {!isArabic ? (
        <div
          data-quran-lang-toggle=""
          role="group"
          aria-label="Quran language"
          dir="ltr"
          className="inline-flex items-center gap-0.5 rounded-full border border-border/60 bg-secondary/40 p-0.5"
        >
          <button
            type="button"
            onClick={() => setQuranLang("ar")}
            aria-pressed={quranLang === "ar"}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
              quranLang === "ar"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            AR
          </button>
          <button
            type="button"
            onClick={() => setQuranLang("en")}
            aria-pressed={quranLang === "en"}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
              quranLang === "en"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            EN
          </button>
        </div>
      ) : null}
      {segment.basmala ? (
        <div className="mb-4 w-full text-3xl leading-none md:mb-6 md:text-4xl">
          <QuranBasmalaLine />
        </div>
      ) : null}
      {contentIsArabic ? (
        blocks.length > 0 ? (
          <MushafPassage blocks={blocks} fallbackText={fallbackText} />
        ) : (
          <p
            dir="rtl"
            className="quran-text w-full text-xl text-foreground md:text-2xl"
            style={{
              textAlign: "justify",
              textAlignLast: "center",
              lineHeight: 2,
            }}
          >
            {fallbackText}
          </p>
        )
      ) : segment.text.trim() || segment.labelEn ? (
        <p
          dir="ltr"
          className="text-center font-sans text-base font-medium leading-loose text-foreground lg:text-lg"
        >
          {segment.text.trim() || segment.labelEn}
        </p>
      ) : null}
      {referenceLabel ? (
        <p
          data-segment-type="quran-reference"
          dir={isArabic ? "rtl" : "ltr"}
          className={cn(
            "text-center text-xs font-medium text-muted-foreground md:text-sm",
            !isArabic && "font-sans",
          )}
        >
          {referenceLabel}
        </p>
      ) : null}
      <SegmentFooter
        segment={segment}
        isArabic={isArabic}
        categoryId={categoryId}
        itemNumber={itemNumber}
        countersEnabled={countersEnabled}
      />
    </div>
  );
}

function SurahDivider() {
  return (
    <div
      data-surah-divider=""
      aria-hidden
      className="flex w-full items-center gap-3 px-2 py-6 md:py-8"
    >
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-border to-transparent" />
      <span className="h-1.5 w-1.5 rotate-45 rounded-[1px] bg-primary/35" />
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
    </div>
  );
}

function whenLabel(when: string | undefined, whenNote: string, isArabic: boolean) {
  if (!when && !whenNote) return "";
  if (isArabic) {
    if (whenNote) return whenNote;
  }
  if (when === "evening") return isArabic ? "المساء" : "Evening";
  if (when === "morning") return isArabic ? "الصباح" : "Morning";
  return when || whenNote;
}

function TextSegment({
  segment,
  isArabic,
  categoryId,
  itemNumber,
  countersEnabled,
  itemTotalCount,
  isMainFallback = false,
}: {
  segment: AzkarSegment;
  isArabic: boolean;
  categoryId: string;
  itemNumber: number;
  countersEnabled: boolean;
  itemTotalCount: number;
  isMainFallback?: boolean;
}) {
  const dir = isArabic ? "rtl" : "ltr";
  const baseTextClass = !isArabic ? "font-sans" : "";
  if (!segment.text.trim()) return null;

  if (isMainFallback) {
    return (
      <div
        data-segment-type={segment.type}
        data-main-fallback=""
        className="flex w-full flex-col items-center gap-2"
      >
        <p
          dir={dir}
          className={cn(
            "text-center text-base font-medium leading-loose text-foreground lg:text-xl",
            baseTextClass,
          )}
        >
          {segment.text}
        </p>
        <SegmentFooter
          segment={segment}
          isArabic={isArabic}
          categoryId={categoryId}
          itemNumber={itemNumber}
          countersEnabled={countersEnabled}
          forceCounter
          fallbackTotalCount={itemTotalCount}
        />
      </div>
    );
  }

  if (segment.type === "optional") {
    return (
      <div
        data-segment-type="optional"
        className="flex w-full flex-col items-center gap-1.5"
      >
        <p
          dir={dir}
          className={cn(
            "text-center text-sm leading-relaxed text-muted-foreground/75 md:text-base",
            baseTextClass,
          )}
        >
          {segment.text}
        </p>
        <SegmentFooter
          segment={segment}
          isArabic={isArabic}
          categoryId={categoryId}
          itemNumber={itemNumber}
          countersEnabled={countersEnabled}
        />
      </div>
    );
  }

  if (segment.type === "note") {
    return (
      <div
        data-segment-type="note"
        className="flex w-full flex-col items-center gap-1.5"
      >
        <p
          dir={dir}
          className={cn(
            "text-center text-xs leading-relaxed text-muted-foreground/85 md:text-sm",
            baseTextClass,
          )}
        >
          {segment.text}
        </p>
        <SegmentFooter
          segment={segment}
          isArabic={isArabic}
          categoryId={categoryId}
          itemNumber={itemNumber}
          countersEnabled={countersEnabled}
        />
      </div>
    );
  }

  if (segment.type === "variant") {
    const label = whenLabel(segment.when, segment.whenNote, isArabic);
    return (
      <div
        data-segment-type="variant"
        data-variant-when={segment.when}
        className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border/50 bg-secondary/20 px-4 py-4"
      >
        {label ? (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            {label}
          </span>
        ) : null}
        <p
          dir={dir}
          className={cn(
            "text-center text-base font-medium leading-loose text-foreground lg:text-xl",
            baseTextClass,
          )}
        >
          {segment.text}
        </p>
        <SegmentFooter
          segment={segment}
          isArabic={isArabic}
          categoryId={categoryId}
          itemNumber={itemNumber}
          countersEnabled={countersEnabled}
        />
      </div>
    );
  }

  if (segment.type === "zekr") {
    const label = whenLabel(segment.when, segment.whenNote, isArabic);
    return (
      <div
        data-segment-type="zekr"
        className="flex w-full flex-col items-center gap-2"
      >
        {label ? (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            {label}
          </span>
        ) : null}
        <p
          dir={dir}
          className={cn(
            "text-center text-base font-medium leading-loose text-foreground lg:text-xl",
            baseTextClass,
          )}
        >
          {segment.text}
        </p>
        <SegmentFooter
          segment={segment}
          isArabic={isArabic}
          categoryId={categoryId}
          itemNumber={itemNumber}
          countersEnabled={countersEnabled}
        />
      </div>
    );
  }

  // narration, hadith, instruction and any future non-recited prose types
  const isInstructionOrNarration =
    segment.type === "instruction" || segment.type === "narration";

  return (
    <div
      data-segment-type={segment.type}
      className="flex w-full flex-col items-center gap-1.5"
    >
      <p
        dir={dir}
        className={cn(
          isInstructionOrNarration
            ? "text-center text-sm font-medium leading-relaxed text-muted-foreground md:text-base"
            : "text-center text-sm leading-relaxed text-muted-foreground md:text-base",
          baseTextClass,
        )}
      >
        {segment.text}
      </p>
      <SegmentFooter
        segment={segment}
        isArabic={isArabic}
        categoryId={categoryId}
        itemNumber={itemNumber}
        countersEnabled={countersEnabled}
      />
    </div>
  );
}

export default function AzkarSegments({
  segments,
  language,
  categoryId,
  itemNumber,
  itemTotalCount,
}: {
  segments: AzkarSegment[];
  language: string;
  categoryId: string;
  itemNumber: number;
  itemTotalCount: number;
}) {
  const isArabic = language === "ar";
  const countersEnabled = COUNTER_CATEGORY_IDS.has(categoryId);
  const hasCounterSegment = segments.some(segmentHasCounter);
  let fallbackMainIndex = -1;
  if (!hasCounterSegment) {
    for (const type of ["hadith", "instruction", "narration"] as const) {
      const index = segments.findIndex(
        (segment) => segment.type === type && segment.text.trim().length > 0,
      );
      if (index !== -1) {
        fallbackMainIndex = index;
        break;
      }
    }
    if (fallbackMainIndex === -1 && segments.length > 0) {
      fallbackMainIndex = 0;
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {segments.map((segment, index) => {
        if (segment.type === "quran") {
          const previousSegment = segments[index - 1];
          const showSurahDivider =
            previousSegment?.type === "quran" &&
            previousSegment.surah !== segment.surah;
          return (
            <Fragment key={`${segment.id}-${index}`}>
              {showSurahDivider ? <SurahDivider /> : null}
              <QuranSegment
                segment={segment}
                isArabic={isArabic}
                categoryId={categoryId}
                itemNumber={itemNumber}
                countersEnabled={countersEnabled}
              />
            </Fragment>
          );
        }

        return (
          <TextSegment
            key={`${segment.id}-${index}`}
            segment={segment}
            isArabic={isArabic}
            categoryId={categoryId}
            itemNumber={itemNumber}
            countersEnabled={countersEnabled}
            itemTotalCount={itemTotalCount}
            isMainFallback={index === fallbackMainIndex}
          />
        );
      })}
    </div>
  );
}
