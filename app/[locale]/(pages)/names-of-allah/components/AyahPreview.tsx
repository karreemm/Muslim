"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import QuranPageRenderer from "@/app/[locale]/(pages)/read-quran/components/general/QuranPageRenderer";
import { useContainerFontSize } from "@/hooks/readQuran";
import GetSurah from "@/lib/services/readQuran/GetSurah";
import type { QuranVerse, QuranWord } from "@/lib/quranLayout/types";
import { useTranslation } from "@/hooks/general/useTranslation";

const surahCache = new Map<number, QuranVerse[]>();
const PREFIXES = "وفبلك";

function normalize(value: string, keepAlef: boolean) {
  return value
    .replace(/\u0670/g, keepAlef ? "ا" : "")
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(.)\1+/g, "$1");
}

const variantsOf = (value: string) => [normalize(value, false), normalize(value, true)];

/** Variants of one name token that can match a Quranic word. */
function tokenVariants(token: string) {
  const bare = token.replace(/^ال/, "");
  const set = new Set<string>([bare]);
  if (bare === "ذو") {
    set.add("ذي");
    set.add("ذا");
  }
  if (bare.length > 2 && bare.endsWith("ي")) set.add(bare.slice(0, -1));
  return [...set].filter((value) => value.length >= 2);
}

function wordMatchesToken(text: string, variants: string[]) {
  for (const word of variantsOf(text)) {
    for (const stem of variants) {
      if (word === stem) return true;
      if (stem.length >= 3 && word.includes(stem)) return true;
      if (stem.length < 3 && word.endsWith(stem)) return true;
    }
  }
  return false;
}

/** Ordered token variants for a name (multi-word names keep their order). */
function nameTokens(nameAr: string) {
  const tokens: string[][] = [];
  for (const variant of variantsOf(nameAr)) {
    const parts: string[] = [];
    for (const part of variant.split(" ").filter(Boolean)) {
      // "ذوالجلال" is written joined in the dataset: treat it as two words
      if (part.startsWith("ذو") && part.length > 2) {
        parts.push("ذو", part.slice(2));
      } else {
        parts.push(part);
      }
    }
    if (parts.length > tokens.length) {
      tokens.length = 0;
      for (const part of parts) tokens.push(tokenVariants(part));
    }
  }
  return tokens;
}

function highlightKeys(verse: QuranVerse, nameAr: string) {
  const keys = new Set<string>();
  const tokens = nameTokens(nameAr);
  if (tokens.length === 0) return keys;

  const words = verse.words.filter((word) => word.char_type_name !== "end");

  if (tokens.length === 1) {
    for (const word of words) {
      if (wordMatchesToken(word.text_uthmani, tokens[0])) {
        keys.add(word.logical_word_key);
      }
    }
    return keys;
  }

  // multi-word name: highlight the contiguous phrase only
  for (let start = 0; start + tokens.length <= words.length; start++) {
    const slice = words.slice(start, start + tokens.length);
    const matches = slice.every((word, index) =>
      wordMatchesToken(word.text_uthmani, tokens[index]),
    );
    if (matches) {
      for (const word of slice) keys.add(word.logical_word_key);
      return keys;
    }
  }

  // fall back to individual tokens when the phrase is split by other words
  for (const word of words) {
    if (tokens.some((token) => wordMatchesToken(word.text_uthmani, token))) {
      keys.add(word.logical_word_key);
    }
  }
  return keys;
}

type AyahPreviewProps = {
  surahNumber: number;
  ayahNumber: number;
  nameAr: string;
};

export default function AyahPreview({
  surahNumber,
  ayahNumber,
  nameAr,
}: AyahPreviewProps) {
  const { t } = useTranslation();
  const contentRef = useRef<HTMLDivElement>(null);
  const { fontSize, lineHeight } = useContainerFontSize(contentRef);
  const [verses, setVerses] = useState<QuranVerse[] | null>(
    () => surahCache.get(surahNumber) ?? null,
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    if (surahCache.has(surahNumber)) {
      setVerses(surahCache.get(surahNumber) ?? []);
      return;
    }

    let alive = true;
    setVerses(null);
    setError(false);

    GetSurah(String(surahNumber))
      .then((loaded) => {
        if (!alive) return;
        const next = loaded as QuranVerse[];
        surahCache.set(surahNumber, next);
        setVerses(next);
      })
      .catch(() => {
        if (alive) setError(true);
      });

    return () => {
      alive = false;
    };
  }, [surahNumber]);

  const verse = useMemo(
    () =>
      verses?.find(
        (candidate) => Number(candidate.verse_key.split(":")[1]) === ayahNumber,
      ) ?? null,
    [verses, ayahNumber],
  );

  const highlightedWordKeys = useMemo(
    () => (verse ? highlightKeys(verse, nameAr) : new Set<string>()),
    [verse, nameAr],
  );

  const pageNumber = verse?.words.find(
    (word: QuranWord) => word.page_number,
  )?.page_number;

  if (error) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {t("namesOfAllah.ayahLoadError")}
      </p>
    );
  }

  if (!verse || !pageNumber) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {t("namesOfAllah.loadingAyah")}
      </p>
    );
  }

  return (
    <div className="mt-4 flex justify-center duration-300 animate-in fade-in">
      <div ref={contentRef} className="w-full max-w-[800px]">
        <QuranPageRenderer
          verses={[verse]}
          pageNumber={Number(pageNumber)}
          fontSize={fontSize}
          lineHeight={lineHeight}
          highlightedWordKeys={highlightedWordKeys}
          forceTopSurahHeaderNumber={surahNumber}
          centerPartialLines
          fitLinesToWidth
          wideHeaderSpacing
          readOnly
          showPageNumber={false}
        />
      </div>
    </div>
  );
}
