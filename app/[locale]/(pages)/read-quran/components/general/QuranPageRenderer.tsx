"use client";

import styles from "@/app/styles/modules/QuranText.module.css";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { QURAN_PAGE_GUTTER } from "@/components/quran/QuranPageSlot";
import { AyahPopover } from "./AyahPopover";
import { surahNames } from "@/constants/quranData";
import QuranSurahHeader from "./QuranSurahHeader";
import { QuranBasmalaLine } from "@/components/quran/QuranBasmalaLine";
import { useQuranPageFont } from "@/hooks/readQuran/useQuranPageFont";
import { useQuranPageLayout } from "@/hooks/readQuran/useQuranPageLayout";
import { useQuranLayoutIndex } from "@/hooks/readQuran/useQuranLayoutIndex";
import { useAyahInteraction } from "@/hooks/readQuran/useAyahInteraction";
import { useWordRangeSelection } from "@/hooks/generateAyahImage/Usewordrangeselection";
import {
  buildWordKeysFilter,
  getVerseByKey,
  loadQuranPage,
} from "@/lib/quranLayout/client";
import type {
  QuranLayoutLine,
  QuranLayoutWord,
  QuranPageFilter,
  QuranVerse,
} from "@/lib/quranLayout/types";
import { TafseerModal } from "@/components/modals/TafseerModal";
import { TranslationModal } from "@/components/modals/TranslationModal";
import { useNavigateToAyahImage } from "@/hooks/generateAyahImage";

interface QuranPageRendererProps {
  fontSize: number;
  lineHeight: number;
  pageNumber?: number;
  showPageNumber?: boolean;
  imageLinePaddingClass?: string;
  highlightedAyahNumber?: number;
  highlightedSurahNumber?: number;
  playingSurahNumber?: number;
  playingAyahNumber?: number;
  onRequestHifz?: (surahNumber: number, ayahNumber: number) => void;
  filter?: QuranPageFilter;
  verses?: QuranVerse[];
  prependSurahHeaders?: { surahNumber: number }[];
  forceTopSurahHeaderNumber?: number;
  imageMode?: boolean;
  forcePrimaryText?: boolean;
  readOnly?: boolean;
  onHeaderReadyChange?: (ready: boolean) => void;
  onLayoutReadyChange?: (ready: boolean) => void;
  fixedHeaderTypography?: boolean;
  loadingSkeletonVariant?: "default" | "ayah-image";
  onSaveToKhatma?: (surahNumber: number, ayahNumber: number) => void;
  khatmaSavedAyah?: { surahNumber: number; ayahNumber: number } | null;
  khatmaListenQueue?: number[];
  isResumeTarget?: boolean;
  /** Intro/deep-link ayah emphasis (primary focus + muted rest). */
  focusSurahNumber?: number;
  focusAyahNumber?: number;
  destinationSurahNumber?: number;
  destinationAyahNumber?: number;
  muteNonFocusAyahs?: boolean;
  /** Treat the destination ayah as muted while another focus is active. */
  muteDestinationAyahs?: boolean;
  /** Logical word keys that should be emphasised inside the page. */
  highlightedWordKeys?: ReadonlySet<string>;
  /** Centre lines that lost words to a page filter (single-ayah previews). */
  centerPartialLines?: boolean;
  /** Scale the text up until the widest line spans the full column. */
  fitLinesToWidth?: boolean;
  /** Use the larger image-mode gap under the surah header/basmala. */
  wideHeaderSpacing?: boolean;
  wordRangeSelection?: {
    enabled: boolean;
    startWordIndex: number;
    endWordIndex: number;
    onStartWordIndexChange: (index: number) => void;
    onEndWordIndexChange: (index: number) => void;
  };
  recitation?: RecitationPageDecoration;
}

export type RecitationWordStatus =
  | "pending"
  | "correct"
  | "wrong"
  | "missed"
  | "unclear";

export interface RecitationPartDecoration {
  status: RecitationWordStatus;
  revealed: boolean;
  lastRecited: boolean;
  hinted?: boolean;
}

export interface RecitationWordDecoration extends RecitationPartDecoration {
  /** 37:130: one layout word, two independently revealed engine words. */
  parts?: [RecitationPartDecoration, RecitationPartDecoration];
}

export interface RecitationPageDecoration {
  /** Keyed by layout word id. */
  words: ReadonlyMap<number, RecitationWordDecoration>;
  /** Layout word ids inside the selected passage. */
  inScopeWordIds: ReadonlySet<number>;
  /** Keyed by verse key, e.g. "2:255". */
  ayahStates?: ReadonlyMap<
    string,
    "current" | "complete" | "mistake" | "skipped"
  >;
  /** Number of confirmed extra words near each verse key. */
  extraCounts?: ReadonlyMap<string, number>;
  onWordActivate?: (word: QuranLayoutWord, partIndex?: number) => void;
  onExtraActivate?: (surah: number, ayah: number) => void;
  /** Absolutely positioned overlay rendered inside the page content. */
  overlay?: React.ReactNode;
}

function recitationTextClass(part: RecitationPartDecoration) {
  if (part.status === "wrong" || part.status === "missed") {
    return "text-destructive";
  }
  if (part.status === "unclear") return "text-info";
  if (part.status === "correct" && part.lastRecited) return "text-primary";
  if (part.hinted) return "text-muted-foreground";
  return "";
}

function splitRecitationHtml(
  word: QuranLayoutWord,
  pageFontActive: boolean,
  count: number,
) {
  const fallback = pageFontActive
    ? word.code_v2 || word.text_uthmani
    : word.text_uthmani;

  if (count <= 1) return [fallback];

  if (pageFontActive) {
    const glyphs = Array.from(word.code_v2 || word.text_uthmani);
    if (glyphs.length >= count) {
      const size = Math.ceil(glyphs.length / count);
      return Array.from({ length: count }, (_, index) =>
        glyphs.slice(index * size, (index + 1) * size).join(""),
      );
    }
  }

  const tokens = (word.text_uthmani || "").split(/\s+/).filter(Boolean);
  if (tokens.length === count) return tokens;

  return [fallback];
}

function RecitationPartMark({
  part,
  onActivate,
}: {
  part: RecitationPartDecoration;
  onActivate?: () => void;
}) {
  if (part.status === "correct") {
    if (!part.lastRecited) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary"
      />
    );
  }

  if (part.status === "pending") return null;

  const badge =
    part.status === "wrong"
      ? "bg-destructive text-destructive-foreground"
      : part.status === "missed"
        ? "bg-destructive/10 text-destructive ring-1 ring-destructive/30"
        : "bg-info/10 text-info ring-1 ring-info/30";
  const icon =
    part.status === "wrong" ? "!" : part.status === "missed" ? "×" : "?";
  const line =
    part.status === "wrong"
      ? "h-0.5 rounded-full bg-destructive"
      : part.status === "missed"
        ? "border-b-2 border-dashed border-destructive/60"
        : "border-b-2 border-dotted border-info/70";

  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 -bottom-px ${line}`}
      />
      <span
        role={onActivate ? "button" : undefined}
        tabIndex={onActivate ? 0 : undefined}
        aria-label={onActivate ? "Show word" : undefined}
        onClick={
          onActivate
            ? (event) => {
                event.stopPropagation();
                onActivate();
              }
            : undefined
        }
        onKeyDown={
          onActivate
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  onActivate();
                }
              }
            : undefined
        }
        className={`absolute left-1/2 -top-2 z-30 flex h-3 w-3 -translate-x-1/2 items-center justify-center rounded-full text-xs font-bold leading-none ${badge} ${
          onActivate ? "pointer-events-auto cursor-pointer" : ""
        }`}
      >
        {icon}
      </span>
    </>
  );
}

const DEFAULT_SKELETON_LINE_WIDTHS = [
  "92%",
  "88%",
  "95%",
  "85%",
  "90%",
  "93%",
  "87%",
  "91%",
  "86%",
  "94%",
  "89%",
  "92%",
  "84%",
  "90%",
  "88%",
];

const AYAH_IMAGE_SKELETON_LINE_WIDTHS = ["96%", "90%", "94%"];

const QuranPageSkeleton = ({
  hasSurahHeader = false,
  variant = "default",
}: {
  hasSurahHeader?: boolean;
  variant?: "default" | "ayah-image";
}) => (
  <div
    className={`w-full flex flex-col items-center animate-pulse ${
      variant === "ayah-image"
        ? "py-1 px-0 bg-transparent border-0 shadow-none mb-0"
        : "max-w-[800px] py-6 bg-card/50 rounded-2xl border-2 border-border/50 shadow-inner mb-6"
    }`}
    style={variant === "ayah-image" ? undefined : { paddingInline: QURAN_PAGE_GUTTER }}
  >
    <div
      className={`w-full flex flex-col items-center ${
        variant === "ayah-image" ? "max-w-none gap-2" : "max-w-[800px] gap-3"
      }`}
    >
      {hasSurahHeader && (
        <>
          <div
            className={`bg-muted rounded-xl mb-2 ${
              variant === "ayah-image" ? "w-full h-14" : "w-full h-16"
            }`}
          />
          <div
            className={`bg-muted rounded-lg mb-4 ${
              variant === "ayah-image" ? "w-[48%] h-7" : "w-[60%] h-8"
            }`}
          />
        </>
      )}
      {(variant === "ayah-image"
        ? AYAH_IMAGE_SKELETON_LINE_WIDTHS
        : DEFAULT_SKELETON_LINE_WIDTHS
      ).map((width, i) => (
        <div
          key={i}
          className={`bg-muted rounded-lg ${variant === "ayah-image" ? "h-7" : "h-8"}`}
          style={{ width }}
        />
      ))}
    </div>
  </div>
);

function groupWordsForJustification(words: QuranLayoutWord[]) {
  const groups: QuranLayoutWord[][] = [];
  for (const word of words) {
    const current = groups.at(-1);
    if (current && current[0].logical_word_key === word.logical_word_key) {
      current.push(word);
    } else {
      groups.push([word]);
    }
  }
  return groups;
}

const widestLineCache = new Map<string, number>();

function buildWidestLineKey(
  pageNumber: number | undefined,
  fontKey: string,
  lines: QuranLayoutLine[],
) {
  let wordCount = 0;
  let charCount = 0;
  for (const line of lines) {
    if (line.line_type !== "ayah") continue;
    for (const word of line.words) {
      wordCount += 1;
      charCount += (word.code_v2?.length ?? 0) + (word.text_uthmani?.length ?? 0);
    }
  }
  // The fingerprint makes the cached width invalidate if the generated page
  // data changes, without hashing the full text on every render.
  return `${pageNumber ?? 0}:${fontKey}:${lines.length}:${wordCount}:${charCount}`;
}

const QuranPageRenderer: React.FC<QuranPageRendererProps> = memo(
  ({
    fontSize,
    lineHeight,
    pageNumber,
    showPageNumber = true,
    imageLinePaddingClass = "px-2",
    highlightedAyahNumber = 0,
    highlightedSurahNumber = 0,
    playingSurahNumber = 0,
    playingAyahNumber = 0,
    onRequestHifz,
    filter,
    verses,
    prependSurahHeaders,
    forceTopSurahHeaderNumber,
    imageMode = false,
    forcePrimaryText = false,
    readOnly = false,
    onHeaderReadyChange,
    onLayoutReadyChange,
    fixedHeaderTypography = false,
    loadingSkeletonVariant = "default",
    onSaveToKhatma,
    khatmaSavedAyah,
    khatmaListenQueue,
    isResumeTarget = false,
    focusSurahNumber = 0,
    focusAyahNumber = 0,
    destinationSurahNumber = 0,
    destinationAyahNumber = 0,
    muteNonFocusAyahs = false,
    muteDestinationAyahs = false,
    highlightedWordKeys,
    centerPartialLines = false,
    fitLinesToWidth = false,
    wideHeaderSpacing = false,
    wordRangeSelection,
    recitation,
  }) => {
    const { fontReadyForPage, fontTriedForPage, pageFontName } =
      useQuranPageFont(pageNumber);
    const { index } = useQuranLayoutIndex();

    const effectiveFilter = useMemo<QuranPageFilter>(() => {
      if (filter) return filter;
      if (verses) return buildWordKeysFilter(verses);
      return { kind: "all" };
    }, [filter, verses]);

    const { filtered, status, error, reload } = useQuranPageLayout(
      pageNumber,
      effectiveFilter,
    );
    const playingSurahStr = playingSurahNumber
      ? playingSurahNumber.toString()
      : undefined;
    const highlightedAyah = playingAyahNumber;
    const pageVerses = useMemo(() => filtered?.verses ?? [], [filtered]);

    const resolveVerse = useCallback(async (verseKey: string) => {
      try {
        return await getVerseByKey(verseKey);
      } catch {
        return undefined;
      }
    }, []);

    const {
      hoveredVerseKey,
      setHoveredVerseKey,
      selectedVerseKey,
      popoverPosition,
      handleWordClick,
      handleClosePopover,
      handleSaveAyah,
      selectedSurahNumber,
      selectedAyahNumber,
      selectedSurahNameAr,
      selectedSurahNameEn,
      modalAyahInfo,
      showTafseerModal,
      setShowTafseerModal,
      showTranslationModal,
      setShowTranslationModal,
      handleOpenTafseer,
      handleOpenTranslation,
    } = useAyahInteraction(pageVerses, resolveVerse);

    const navigateToAyahImage = useNavigateToAyahImage();

    const isWordRangeSelectionEnabled = !!wordRangeSelection?.enabled;
    const allowAyahInteraction = !imageMode && !isWordRangeSelectionEnabled && !readOnly;

    const handleConvertToImage = useMemo(() => {
      if (imageMode || !allowAyahInteraction) return undefined;
      return () => {
        navigateToAyahImage(selectedSurahNumber, selectedAyahNumber);
      };
    }, [
      selectedSurahNumber,
      selectedAyahNumber,
      navigateToAyahImage,
      imageMode,
      allowAyahInteraction,
    ]);

    const totalSelectableWords = useMemo(
      () =>
        pageVerses.reduce(
          (count, verse) =>
            count + verse.words.filter((word) => word.char_type_name !== "end").length,
          0,
        ),
      [pageVerses],
    );

    const {
      normalizedSelectionStart,
      normalizedSelectionEnd,
      maxSelectableWordIndex,
      wordRefs,
      activeHandle,
      handleSelectionPointerMove,
      endSelectionDrag,
      startSelectionDrag,
      handleSelectableWordClick,
    } = useWordRangeSelection(wordRangeSelection, totalSelectableWords);

    const layoutReady =
      status === "ready" &&
      !!filtered &&
      (!pageNumber || filtered.page.page_number === pageNumber);
    const pageFontActive = !!pageFontName && fontReadyForPage;

    const contentRef = useRef<HTMLDivElement>(null);
    const measureContextRef = useRef<CanvasRenderingContext2D | null>(null);
    const [containerWidth, setContainerWidth] = useState(0);
    const [fittedFontSize, setFittedFontSize] = useState(fontSize);
    const [referenceLines, setReferenceLines] = useState<QuranLayoutLine[] | null>(null);

    // Fitting to the full page keeps single-ayah previews at the same size as
    // the reader, where complete lines span the whole column.
    useEffect(() => {
      if (!fitLinesToWidth || !pageNumber) return;

      let alive = true;
      loadQuranPage(pageNumber)
        .then((layout) => {
          if (alive) setReferenceLines(layout.lines);
        })
        .catch(() => {
          if (alive) setReferenceLines(null);
        });

      return () => {
        alive = false;
      };
    }, [fitLinesToWidth, pageNumber]);

    useEffect(() => {
      const element = contentRef.current;
      if (!element) return;

      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerWidth(entry.contentRect.width);
        }
      });
      observer.observe(element);
      setContainerWidth(element.getBoundingClientRect().width);
      return () => observer.disconnect();
    }, [layoutReady]);

    useLayoutEffect(() => {
      if (!layoutReady || !contentRef.current || !filtered) return;

      const content = contentRef.current;
      const available = (containerWidth || content.clientWidth) - (imageMode ? 16 : 0);
      if (available <= 0) return;

      if (!measureContextRef.current) {
        measureContextRef.current = document.createElement("canvas").getContext("2d");
      }
      const context = measureContextRef.current;
      if (!context) return;

      const referenceSize = 100;
      const fontKey = pageFontActive ? pageFontName : "fallback";
      const measurementLines =
        fitLinesToWidth && referenceLines ? referenceLines : filtered.lines;
      const cacheKey = buildWidestLineKey(pageNumber, fontKey, measurementLines);
      let widestLine = widestLineCache.get(cacheKey);

      if (widestLine === undefined) {
        const fontFamily = pageFontActive
          ? `'${pageFontName}'`
          : "'Amiri Quran', 'Amiri', serif";
        context.font = `${referenceSize}px ${fontFamily}`;
        widestLine = 0;
        for (const line of measurementLines) {
          if (line.line_type !== "ayah" || line.words.length === 0) continue;
          const text = pageFontActive
            ? line.words.map((word) => word.code_v2 || "").join("")
            : line.words.map((word) => word.text_uthmani || "").join(" ");
          widestLine = Math.max(widestLine, context.measureText(text).width);
        }
        if (widestLine > 0) widestLineCache.set(cacheKey, widestLine);
      }

      if (!widestLine || widestLine <= 0) return;

      const sizeCap = fitLinesToWidth ? Number.POSITIVE_INFINITY : fontSize;
      const nextSize = Math.max(
        7,
        Math.min(sizeCap, referenceSize * (available / widestLine) * 0.99),
      );
      if (Math.abs(nextSize - fittedFontSize) > 0.25) {
        setFittedFontSize(nextSize);
      }
    }, [
      containerWidth,
      filtered,
      fittedFontSize,
      fontSize,
      imageMode,
      layoutReady,
      pageFontActive,
      pageFontName,
      referenceLines,
      fitLinesToWidth,
    ]);

    useEffect(() => {
      onLayoutReadyChange?.(!!layoutReady);
    }, [layoutReady, onLayoutReadyChange]);

    const hasFlushLines = useMemo(
      () =>
        !!filtered?.lines.some(
          (line) =>
            line.line_type === "ayah" &&
            !line.is_centered &&
            !(imageMode && line.is_partial) &&
            line.words.length > 0,
        ),
      [filtered, imageMode],
    );

    if (status === "error") {
      return (
        <div className="w-full flex flex-col items-center gap-3 py-10 px-4 text-center">
          <p className="text-sm text-muted-foreground">
            {error?.message ?? "Failed to load this Quran page."}
          </p>
          <button
            type="button"
            onClick={reload}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-primary/40 hover:text-primary"
          >
            Retry
          </button>
        </div>
      );
    }

    if (pageNumber && (!layoutReady || !fontTriedForPage)) {
      const hasSurahHeader =
        loadingSkeletonVariant === "ayah-image"
          ? !!forceTopSurahHeaderNumber || !!prependSurahHeaders?.length
          : !!prependSurahHeaders?.length ||
            !!forceTopSurahHeaderNumber ||
            !!filtered?.lines.some((line) => line.line_type === "surah_name");

      return (
        <QuranPageSkeleton
          hasSurahHeader={hasSurahHeader}
          variant={loadingSkeletonVariant}
        />
      );
    }

    const suppressLayoutHeaders = forceTopSurahHeaderNumber !== undefined;
    const seenAyahs = new Set<string>();
    let globalSelectableWordIndex = -1;

    const isVerseHighlighted = (verseKey: string) => {
      const [wordSurah, wordAyah] = verseKey.split(":");
      const byPlayer =
        !!playingSurahStr &&
        wordSurah === playingSurahStr &&
        wordAyah === highlightedAyah.toString();
      if (byPlayer) return true;
      return (
        highlightedSurahNumber > 0 &&
        highlightedAyahNumber > 0 &&
        wordSurah === highlightedSurahNumber.toString() &&
        wordAyah === highlightedAyahNumber.toString()
      );
    };

    const getAyahHighlightState = (verseKey: string) => {
      const [wordSurah, wordAyah] = verseKey.split(":");
      const surahNumber = Number(wordSurah);
      const ayahNumber = Number(wordAyah);
      const isFocus =
        focusSurahNumber > 0 &&
        focusAyahNumber > 0 &&
        surahNumber === focusSurahNumber &&
        ayahNumber === focusAyahNumber;
      const isDestination =
        destinationSurahNumber > 0 &&
        destinationAyahNumber > 0 &&
        surahNumber === destinationSurahNumber &&
        ayahNumber === destinationAyahNumber;
      return { isFocus, isDestination };
    };

    const getWordStateClass = (verseKey: string) => {
      const isHighlighted = isVerseHighlighted(verseKey);
      const { isFocus, isDestination } = getAyahHighlightState(verseKey);
      const destinationActive = isDestination && !muteDestinationAyahs;
      const isMuted =
        muteNonFocusAyahs && !isFocus && !destinationActive;
      const isHovered =
        hoveredVerseKey === verseKey || selectedVerseKey === verseKey;
      return [
        "rounded transition-all duration-200",
        isHighlighted || isFocus || destinationActive
          ? "text-primary"
          : isMuted
            ? "text-muted-foreground/45"
            : "",
        allowAyahInteraction ? "cursor-pointer" : "",
        !isHighlighted &&
        !isFocus &&
        !destinationActive &&
        allowAyahInteraction &&
        isHovered
          ? "text-primary"
          : allowAyahInteraction
            ? "hover:text-primary"
            : "",
      ]
        .filter(Boolean)
        .join(" ");
    };

    const renderWord = (word: QuranLayoutWord, includeAyahId: boolean) => {
      const isAyahNumber = word.char_type_name === "end";
      const isNameWord =
        !isAyahNumber && !!highlightedWordKeys?.has(word.logical_word_key);

      if (!isAyahNumber) {
        globalSelectableWordIndex += 1;
      }

      const wordRangeIndex = globalSelectableWordIndex;
      const isSelectedWord =
        !isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex >= normalizedSelectionStart &&
        wordRangeIndex <= normalizedSelectionEnd;
      const isUnselectedWord =
        !isAyahNumber && isWordRangeSelectionEnabled && !isSelectedWord;
      const isSelectionStartWord =
        !isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex === normalizedSelectionStart;
      const isSelectionEndWord =
        !isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex === normalizedSelectionEnd;
      const isCollapsedSelection = normalizedSelectionStart === normalizedSelectionEnd;
      const isSelectedAyahNumber =
        isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex >= normalizedSelectionStart &&
        wordRangeIndex <= normalizedSelectionEnd;

      const isPrevInSelection =
        !isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex > 0 &&
        wordRangeIndex - 1 >= normalizedSelectionStart &&
        wordRangeIndex - 1 <= normalizedSelectionEnd;
      const isNextInSelection =
        !isAyahNumber &&
        isWordRangeSelectionEnabled &&
        wordRangeIndex < maxSelectableWordIndex &&
        wordRangeIndex + 1 >= normalizedSelectionStart &&
        wordRangeIndex + 1 <= normalizedSelectionEnd;

      const [wordSurah, wordAyah] = word.verse_key.split(":");
      const ayahId =
        includeAyahId && !isAyahNumber && wordSurah && wordAyah
          ? `ayah-${wordAyah}-${wordSurah}`
          : undefined;

      const ayahState = recitation?.ayahStates?.get(word.verse_key);
      const isOutOfScope = recitation
        ? !recitation.inScopeWordIds.has(word.id)
        : false;

      if (isAyahNumber) {
        return (
          <span
            key={word.id}
            data-verse-key={word.verse_key}
            data-logical-word-key={word.logical_word_key}
            data-quran-word=""
            data-ayah-end=""
            className={`relative inline-block align-baseline ${
              isOutOfScope
                ? "text-muted-foreground/40"
                : ayahState === "current"
                  ? "text-primary"
                  : ""
            } ${getWordStateClass(word.verse_key)}`}
            style={{ fontFamily: pageFontActive ? "inherit" : undefined }}
          >
            {pageFontActive ? (
              <span
                className="inline-block align-baseline"
                style={
                  isWordRangeSelectionEnabled
                    ? {
                        opacity: isSelectedAyahNumber ? 1 : 0.45,
                        fontFamily: "inherit",
                      }
                    : { fontFamily: "inherit" }
                }
                dangerouslySetInnerHTML={{
                  __html: word.code_v2 || word.text_uthmani,
                }}
              />
            ) : (
              <span
                className={`${styles.ayahNumberWrapper} inline-flex items-center gap-1 mx-1`}
              >
                <span
                  className="text-sm"
                  style={{
                    color: forcePrimaryText ? "hsl(var(--primary))" : undefined,
                    opacity: 0.6,
                  }}
                >
                  ﴿
                </span>
                <span
                  dangerouslySetInnerHTML={{ __html: word.text_uthmani }}
                  className={styles.ayahNumberText}
                />
                <span
                  className="text-sm"
                  style={{
                    color: forcePrimaryText ? "hsl(var(--primary))" : undefined,
                    opacity: 0.6,
                  }}
                >
                  ﴾
                </span>
              </span>
            )}
            {recitation && !isOutOfScope
              ? (() => {
                  const extraCount =
                    recitation.extraCounts?.get(word.verse_key) ?? 0;
                  if (extraCount === 0) return null;
                  const interactive = !!recitation.onExtraActivate;
                  return (
                    <span
                      role={interactive ? "button" : undefined}
                      tabIndex={interactive ? 0 : undefined}
                      aria-label={
                        interactive
                          ? `Extra words near ${word.verse_key}`
                          : undefined
                      }
                      onClick={
                        interactive
                          ? (event) => {
                              event.stopPropagation();
                              recitation.onExtraActivate?.(
                                Number(wordSurah),
                                Number(wordAyah),
                              );
                            }
                          : undefined
                      }
                      onKeyDown={
                        interactive
                          ? (event) => {
                              if (
                                event.key === "Enter" ||
                                event.key === " "
                              ) {
                                event.preventDefault();
                                recitation.onExtraActivate?.(
                                  Number(wordSurah),
                                  Number(wordAyah),
                                );
                              }
                            }
                          : undefined
                      }
                      className="absolute bottom-full left-1/2 z-20 mb-0.5 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs font-bold leading-none shadow-sm"
                    >
                      +
                    </span>
                  );
                })()
              : null}
          </span>
        );
      }

      const wordDecoration = recitation?.words.get(word.id);
      const wordInScope = recitation
        ? recitation.inScopeWordIds.has(word.id)
        : true;

      const recitationContent = recitation ? (
        (() => {
          const parts =
            wordDecoration?.parts ??
            (wordDecoration ? [wordDecoration] : []);
          if (parts.length === 0) {
            return (
              <span
                className={styles.quranWord}
                style={{ visibility: "hidden" }}
                dangerouslySetInnerHTML={{
                  __html: pageFontActive
                    ? word.code_v2 || word.text_uthmani
                    : word.text_uthmani,
                }}
              />
            );
          }

          const htmlParts = splitRecitationHtml(
            word,
            pageFontActive,
            parts.length,
          );

          const actionable =
            wordInScope &&
            !!wordDecoration &&
            wordDecoration.status !== "correct";

          if (parts.length === 1) {
            const part = parts[0];
            return (
              <>
                <span
                  className={`${styles.quranWord} ${recitationTextClass(part)}`}
                  style={{
                    visibility: part.revealed ? "visible" : "hidden",
                    fontFamily: pageFontActive ? "inherit" : undefined,
                    cursor: actionable ? "pointer" : undefined,
                  }}
                  onClick={
                    actionable
                      ? (event) => {
                          event.stopPropagation();
                          recitation.onWordActivate?.(word);
                        }
                      : undefined
                  }
                  dangerouslySetInnerHTML={{
                    __html: htmlParts[0] ?? "",
                  }}
                />
                <RecitationPartMark
                  part={part}
                  onActivate={
                    actionable
                      ? () => recitation.onWordActivate?.(word)
                      : undefined
                  }
                />
              </>
            );
          }

          return parts.map((part, index) => (
            <span
              key={index}
              className="relative z-10 inline-block"
              data-recitation-part={index}
              data-recitation-line={
                part.status === "pending" && !part.revealed
                  ? "show"
                  : undefined
              }
              onClick={
                actionable
                  ? (event) => {
                      event.stopPropagation();
                      recitation.onWordActivate?.(word, index);
                    }
                  : undefined
              }
            >
              <span
                className={`${styles.quranWord} ${recitationTextClass(part)}`}
                style={{
                  visibility: part.revealed ? "visible" : "hidden",
                  fontFamily: pageFontActive ? "inherit" : undefined,
                  cursor: actionable ? "pointer" : undefined,
                }}
                dangerouslySetInnerHTML={{
                  __html: htmlParts[index] ?? "",
                }}
              />
              <RecitationPartMark
                part={part}
                onActivate={
                  actionable
                    ? () => recitation.onWordActivate?.(word, index)
                    : undefined
                }
              />
            </span>
          ));
        })()
      ) : null;

      const wordContent = (
        <>
          <span
            ref={(element) => {
              if (isWordRangeSelectionEnabled) {
                wordRefs.current[wordRangeIndex] = element;
              }
            }}
            data-word-range-index={
              isWordRangeSelectionEnabled ? wordRangeIndex : undefined
            }
            className={`${styles.quranWord} ${
              isWordRangeSelectionEnabled
                ? "relative inline-block rounded-[0.1em] px-[0.08em]"
                : ""
            } ${
              isSelectedWord && isWordRangeSelectionEnabled && !isPrevInSelection
                ? "rounded-s-[0.1em]"
                : ""
            } ${
              isSelectedWord && isWordRangeSelectionEnabled && !isNextInSelection
                ? "rounded-e-[0.1em]"
                : ""
            }`}
            style={
              isWordRangeSelectionEnabled
                ? {
                    backgroundImage: isSelectedWord
                      ? "linear-gradient(to bottom, hsl(var(--primary) / 0.18), hsl(var(--primary) / 0.18))"
                      : "none",
                    backgroundSize: "100% 45%",
                    backgroundPosition: "0 92%",
                    backgroundRepeat: "no-repeat",
                    boxShadow: isSelectedWord
                      ? "inset 0 -2px 0 0 hsl(var(--primary) / 0.55)"
                      : "none",
                    opacity: isUnselectedWord ? 0.45 : 1,
                    cursor: "pointer",
                    fontFamily: "inherit",
                    transition: "opacity 0.3s ease, box-shadow 0.15s ease",
                    WebkitUserSelect: "none",
                    userSelect: "none",
                  }
                : pageFontActive
                  ? { fontFamily: "inherit" }
                  : undefined
            }
            onMouseEnter={(event) => {
              if (isWordRangeSelectionEnabled && !isSelectedWord) {
                event.currentTarget.style.backgroundImage =
                  "linear-gradient(to bottom, hsl(var(--primary) / 0.1), hsl(var(--primary) / 0.1))";
              }
            }}
            onMouseLeave={(event) => {
              if (isWordRangeSelectionEnabled && !isSelectedWord) {
                event.currentTarget.style.backgroundImage = "none";
                event.currentTarget.style.boxShadow = "none";
              }
            }}
            onClick={() =>
              isWordRangeSelectionEnabled && handleSelectableWordClick(wordRangeIndex)
            }
            dangerouslySetInnerHTML={{
              __html: pageFontActive
                ? word.code_v2 || word.text_uthmani
                : word.text_uthmani,
            }}
          />

          {isSelectionStartWord && (
            <span
              role="slider"
              aria-label="Selection start"
              aria-valuemin={1}
              aria-valuemax={totalSelectableWords}
              aria-valuenow={normalizedSelectionStart + 1}
              className={`
                absolute right-0 bottom-0 z-30 translate-x-1/2
                flex flex-col items-center justify-between
                h-[1.4em] w-5 cursor-ew-resize
                transition-transform duration-150 ease-out
                hover:scale-110
                ${activeHandle === "start" ? "scale-125" : ""}
              `}
              style={{
                touchAction: "none",
                WebkitUserSelect: "none",
                userSelect: "none",
                padding: "0 6px",
              }}
              onPointerDown={(event) => startSelectionDrag(event, "start")}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border-2 shadow-selection"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground))",
                  borderColor: "hsl(var(--quran-surface) / 0.95)",
                }}
              />
              <span
                className="w-[2px] flex-1"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground) / 0.9)",
                }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border-2 shadow-selection"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground))",
                  borderColor: "hsl(var(--quran-surface) / 0.95)",
                }}
              />
            </span>
          )}

          {isSelectionEndWord && !isCollapsedSelection && (
            <span
              role="slider"
              aria-label="Selection end"
              aria-valuemin={1}
              aria-valuemax={totalSelectableWords}
              aria-valuenow={normalizedSelectionEnd + 1}
              className={`
                absolute left-0 bottom-0 z-30 -translate-x-1/2
                flex flex-col items-center justify-between
                h-[1.4em] w-5 cursor-ew-resize
                transition-transform duration-150 ease-out
                hover:scale-110
                ${activeHandle === "end" ? "scale-125" : ""}
              `}
              style={{
                touchAction: "none",
                WebkitUserSelect: "none",
                userSelect: "none",
                padding: "0 6px",
              }}
              onPointerDown={(event) => startSelectionDrag(event, "end")}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border-2 shadow-selection"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground))",
                  borderColor: "hsl(var(--quran-surface) / 0.95)",
                }}
              />
              <span
                className="w-[2px] flex-1"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground) / 0.9)",
                }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border-2 shadow-selection"
                style={{
                  backgroundColor: "hsl(var(--quran-surface-foreground))",
                  borderColor: "hsl(var(--quran-surface) / 0.95)",
                }}
              />
            </span>
          )}
        </>
      );

      return (
        <span
          key={word.id}
          id={ayahId}
          data-verse-key={word.verse_key}
          data-logical-word-key={word.logical_word_key}
          data-quran-word=""
          data-recitation-status={wordDecoration?.status}
          data-recitation-in-scope={recitation ? wordInScope : undefined}
          data-recitation-last={
            wordDecoration?.lastRecited ? "true" : undefined
          }
          data-recitation-line={
            recitation &&
            !wordDecoration?.parts &&
            wordDecoration?.status === "pending" &&
            !wordDecoration.revealed
              ? "show"
              : undefined
          }
          className={`relative inline-block align-baseline ${recitation ? "z-10" : ""} ${getWordStateClass(word.verse_key)} ${
            isNameWord ? "text-primary" : ""
          }`}
          style={{ fontFamily: pageFontActive ? "inherit" : undefined }}
        >
          {recitation ? recitationContent : wordContent}
        </span>
      );
    };

    const renderHeader = (
      headerSurahNumber: number,
      key: string,
      showBasmala = false,
      inGrid = false,
    ) => {
      const info = surahNames.find((surah) => surah.number === headerSurahNumber);
      if (!info) return null;
      const surahHasBasmala =
        index?.surahs.find((surah) => surah.number === headerSurahNumber)?.basmalaPage !=
        null;
      return (
        <div
          key={key}
          className={`w-full ${imageMode || wideHeaderSpacing ? "mb-12" : "mb-5"}`}
          style={{
            fontFamily: "var(--font-amiri-quran), 'Amiri', serif",
            ...(inGrid
              ? {
                  gridColumn: "1 / -1",
                  width: "100%",
                  contain: hasFlushLines ? "inline-size" : undefined,
                }
              : {}),
          }}
        >
          <QuranSurahHeader
            surahNameAr={info.arTashkeel}
            surahNumber={headerSurahNumber}
            usePrimaryText={forcePrimaryText}
            onReadyChange={onHeaderReadyChange}
            fixedTypography={fixedHeaderTypography}
            showBasmala={showBasmala && surahHasBasmala}
          />
        </div>
      );
    };

    const getVerseKeyFromTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return undefined;
      return target.closest<HTMLElement>("[data-verse-key]")?.dataset.verseKey;
    };

    const handleDelegatedClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!allowAyahInteraction) return;
      const verseKey = getVerseKeyFromTarget(event.target);
      if (verseKey) handleWordClick(event, verseKey);
    };

    const handleDelegatedMouseOver = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!allowAyahInteraction) return;
      const verseKey = getVerseKeyFromTarget(event.target);
      if (verseKey) setHoveredVerseKey(verseKey);
    };

    const handleDelegatedMouseOut = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!allowAyahInteraction) return;
      const currentKey = getVerseKeyFromTarget(event.target);
      const nextKey = getVerseKeyFromTarget(event.relatedTarget);
      if (currentKey !== nextKey) setHoveredVerseKey(null);
    };

    const renderLine = (line: QuranLayoutLine) => {
      if (line.line_type === "surah_name") {
        if (suppressLayoutHeaders || line.surah_number === null) return null;
        return renderHeader(line.surah_number, `surah-${line.line_number}`, false, true);
      }

      if (line.line_type === "basmallah") {
        if (suppressLayoutHeaders) return null;
        return (
          <div
            key={`basmala-${line.line_number}`}
            className="w-full"
            style={{
              marginBottom: "max(2.5rem, 1.25em)",
              gridColumn: "1 / -1",
              width: "100%",
              contain: hasFlushLines ? "inline-size" : undefined,
            }}
          >
            <QuranBasmalaLine />
          </div>
        );
      }

      if (line.words.length === 0) return null;

      const groups = groupWordsForJustification(line.words);
      // Image exports only contain part of a mushaf line. Justifying those
      // partial lines stretches a few words across the full width, so center
      // them instead while keeping complete lines flush.
      const isCenteredLine =
        line.is_centered || ((imageMode || centerPartialLines) && !!line.is_partial);

      return (
        <div
          key={line.line_number}
          data-quran-line={line.line_number}
          data-line-centered={isCenteredLine ? "true" : "false"}
          className={
            imageMode
              ? `${imageLinePaddingClass} mb-1 leading-relaxed`
              : "mb-2 leading-loose"
          }
          style={{
            gridColumn: hasFlushLines ? 2 : 1,
            display: "flex",
            direction: "rtl",
            alignItems: "baseline",
            justifyContent: isCenteredLine ? "center" : "space-between",
            whiteSpace: "nowrap",
            lineHeight,
            gap: pageFontActive ? 0 : "0.25em",
            ...(isCenteredLine && hasFlushLines
              ? { contain: "inline-size" as const }
              : {}),
          }}
        >
          {groups.map((group) => {
            const firstWord = group[0];
            const isFirstWordOfAyah =
              !!firstWord.verse_key && !seenAyahs.has(firstWord.verse_key);
            if (isFirstWordOfAyah) seenAyahs.add(firstWord.verse_key);

            if (group.length === 1) {
              return renderWord(firstWord, isFirstWordOfAyah);
            }

            const [wordSurah, wordAyah] = firstWord.verse_key.split(":");
            const groupHasNameWord = group.some((word) =>
              highlightedWordKeys?.has(word.logical_word_key),
            );
            return (
              <span
                key={`${firstWord.id}-joined`}
                id={isFirstWordOfAyah ? `ayah-${wordAyah}-${wordSurah}` : undefined}
                data-verse-key={firstWord.verse_key}
                data-logical-word-key={firstWord.logical_word_key}
                data-quran-word=""
                className={`relative inline-block align-baseline ${getWordStateClass(firstWord.verse_key)} ${
                  groupHasNameWord ? "text-primary" : ""
                }`}
                style={{
                  fontFamily: pageFontActive ? "inherit" : undefined,
                  whiteSpace: "nowrap",
                }}
              >
                {group.map((word) => renderWord(word, false))}
              </span>
            );
          })}
        </div>
      );
    };

    return (
      <div
        className={`w-full flex flex-col items-center relative ${
          imageMode
            ? "h-full max-w-none justify-start py-0 px-0 bg-transparent border-0 shadow-none mb-0 backdrop-blur-none"
            : `max-w-[800px] justify-start py-6 bg-card/40 rounded-2xl border shadow-lg mb-6 backdrop-blur-sm transition-[border-color,box-shadow] duration-500 ${
                isResumeTarget
                  ? "border-primary/60 shadow-primary/20 ring-2 ring-primary/40"
                  : "border-border/50 shadow-primary/5"
              }`
        }`}
        style={{
          direction: "rtl",
          ...(imageMode ? {} : { paddingInline: QURAN_PAGE_GUTTER }),
        }}
      >
        {!imageMode && (
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-primary/5 rounded-2xl pointer-events-none" />
        )}
        <div
          ref={contentRef}
          className={`relative z-10 w-full ${
            imageMode ? "h-full max-w-none" : "flex max-w-[800px] flex-1 flex-col"
          }`}
          style={{
            fontFamily: pageFontActive
              ? `'${pageFontName}'`
              : "var(--font-amiri-quran), 'Amiri', serif",
            fontSize: `${fittedFontSize}px`,
            lineHeight,
            color: forcePrimaryText
              ? "hsl(var(--primary))"
              : imageMode
                ? "hsl(var(--quran-surface-foreground))"
                : undefined,
            userSelect: isWordRangeSelectionEnabled && imageMode ? "none" : undefined,
            WebkitUserSelect:
              isWordRangeSelectionEnabled && imageMode ? "none" : undefined,
          }}
          onClick={allowAyahInteraction ? handleDelegatedClick : undefined}
          onMouseOver={allowAyahInteraction ? handleDelegatedMouseOver : undefined}
          onMouseOut={allowAyahInteraction ? handleDelegatedMouseOut : undefined}
          onPointerMove={
            isWordRangeSelectionEnabled ? handleSelectionPointerMove : undefined
          }
          onPointerUp={isWordRangeSelectionEnabled ? endSelectionDrag : undefined}
          onPointerCancel={isWordRangeSelectionEnabled ? endSelectionDrag : undefined}
        >
          {recitation?.overlay}
          {forceTopSurahHeaderNumber !== undefined &&
            renderHeader(forceTopSurahHeaderNumber, "forced-top-header", true)}

          {!suppressLayoutHeaders &&
            prependSurahHeaders?.map((header) =>
              renderHeader(header.surahNumber, `prepend-${header.surahNumber}`),
            )}

          <div
            className="w-full"
            style={{
              display: "grid",
              gridTemplateColumns: hasFlushLines ? "1fr max-content 1fr" : "1fr",
            }}
          >
            {filtered?.lines.map(renderLine)}
          </div>

          {pageNumber && showPageNumber && (
            <div
              data-quran-page-number=""
              className={`font-medium w-full text-center ${
                imageMode
                  ? "mt-2 pt-2 border-t border-border/20"
                  : "mt-auto pt-4 border-t border-border/30"
              } ${forcePrimaryText ? "" : "text-muted-foreground"}`}
              style={{
                fontSize: "clamp(8px, 0.34em, 24px)",
                ...(forcePrimaryText
                  ? { color: "hsl(var(--primary))", opacity: 0.7 }
                  : imageMode
                    ? {
                        color: "hsl(var(--quran-surface-foreground))",
                        opacity: 0.65,
                      }
                    : {}),
              }}
            >
              {pageNumber}
            </div>
          )}
        </div>

        {selectedVerseKey && (
          <AyahPopover
            isOpen={!!selectedVerseKey}
            ayahNumber={selectedAyahNumber}
            surahNumber={selectedSurahNumber}
            position={popoverPosition}
            onClose={handleClosePopover}
            onSave={handleSaveAyah}
            onOpenTafseer={handleOpenTafseer}
            onOpenTranslation={handleOpenTranslation}
            onConvertToImage={handleConvertToImage}
            onStartHifz={() => {
              handleClosePopover();
              onRequestHifz?.(selectedSurahNumber, selectedAyahNumber);
            }}
            khatmaMode={!!onSaveToKhatma}
            onSaveToKhatma={
              onSaveToKhatma
                ? () => onSaveToKhatma(selectedSurahNumber, selectedAyahNumber)
                : undefined
            }
            isSavedToKhatma={
              !!khatmaSavedAyah &&
              khatmaSavedAyah.surahNumber === selectedSurahNumber &&
              khatmaSavedAyah.ayahNumber === selectedAyahNumber
            }
            listenQueue={khatmaListenQueue}
            surahNameAr={selectedSurahNameAr}
            surahNameEn={selectedSurahNameEn}
          />
        )}

        <TafseerModal
          isOpen={showTafseerModal}
          onClose={() => setShowTafseerModal(false)}
          surahNumber={modalAyahInfo?.surahNumber || 0}
          ayahNumber={modalAyahInfo?.ayahNumber || 0}
          surahNameAr={modalAyahInfo?.surahNameAr}
          surahNameEn={modalAyahInfo?.surahNameEn}
        />
        <TranslationModal
          isOpen={showTranslationModal}
          onClose={() => setShowTranslationModal(false)}
          surahNumber={modalAyahInfo?.surahNumber || 0}
          ayahNumber={modalAyahInfo?.ayahNumber || 0}
          surahNameAr={modalAyahInfo?.surahNameAr}
          surahNameEn={modalAyahInfo?.surahNameEn}
        />
      </div>
    );
  },
);

QuranPageRenderer.displayName = "QuranPageRenderer";

export default QuranPageRenderer;
