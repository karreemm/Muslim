"use client";

import { useEffect, useMemo, useRef } from "react";

import QuranPageRenderer, {
  type RecitationPartDecoration,
  type RecitationWordDecoration,
} from "@/app/[locale]/(pages)/read-quran/components/general/QuranPageRenderer";
import { QuranPageSlot } from "@/components/quran/QuranPageSlot";
import { RecitationLineOverlay } from "@/components/recitation/RecitationLineOverlay";
import { buildWordKeysFilter } from "@/lib/quranLayout/client";
import { useContainerFontSize } from "@/hooks/readQuran/useContainerFontSize";
import { buildLayoutWordBindings } from "@/lib/recitation/data/layoutWordBindings";
import type { RecitationPassage } from "@/lib/recitation/data/recitationPassage";
import type { RecitationState } from "@/lib/recitation/engine/tilawaReducer";
import {
  confirmedPronunciationNoteKeys,
  effectiveWordStatus,
} from "@/lib/recitation/matching/pronunciation";
import type { QuranLayoutWord } from "@/lib/quranLayout/types";

interface RecitationPageViewProps {
  passage: RecitationPassage;
  mode: "full" | "range";
  state: RecitationState;
  initialAyah: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onWordActivate: (word: QuranLayoutWord, partIndex?: number) => void;
  onExtraActivate: (surah: number, ayah: number) => void;
}

const PENDING: RecitationPartDecoration = {
  status: "pending",
  revealed: false,
  lastRecited: false,
  hinted: false,
};

export function RecitationPageView({
  passage,
  mode,
  state,
  initialAyah,
  containerRef,
  onWordActivate,
  onExtraActivate,
}: RecitationPageViewProps) {
  const initialScrolledRef = useRef(false);
  const { fontSize, lineHeight } = useContainerFontSize(containerRef);
  const initialPage = useMemo(() => {
    const verseKey = `${passage.surah}:${initialAyah}`;
    for (const verse of passage.verses) {
      if (verse.verse_key === verseKey) {
        return verse.words[0]?.page_number ?? passage.pageNumbers[0];
      }
    }
    return passage.pageNumbers[0];
  }, [initialAyah, passage]);

  useEffect(() => {
    if (initialScrolledRef.current) return;

    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tryScroll = () => {
      const element = document.getElementById(
        `ayah-${initialAyah}-${passage.surah}`,
      );
      if (element) {
        initialScrolledRef.current = true;
        const rect = element.getBoundingClientRect();
        window.scrollTo({
          top: Math.max(
            0,
            window.scrollY + rect.top - window.innerHeight * 0.3,
          ),
          behavior: "auto",
        });
        return;
      }

      attempts += 1;
      if (attempts <= 50) timer = setTimeout(tryScroll, 100);
    };

    tryScroll();

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [initialAyah, passage.surah]);

  const bindings = useMemo(
    () => buildLayoutWordBindings(passage.verses),
    [passage.verses],
  );

  const pageFilter = useMemo(
    () =>
      mode === "range"
        ? buildWordKeysFilter(passage.verses)
        : { kind: "surah" as const, surahNumber: passage.surah },
    [mode, passage.surah, passage.verses],
  );

  const {
    words: wordStates,
    expected,
    extras,
    current,
    pronunciationNotes,
  } = state;
  const currentKey = current ? `${current.surah}:${current.ayah}` : null;

  const decoration = useMemo(() => {
    const words = new Map<number, RecitationWordDecoration>();
    const noteKeys = confirmedPronunciationNoteKeys(pronunciationNotes);

    for (const binding of bindings.values()) {
      const parts = binding.expectedIndices.map((index) => {
        const key = `${binding.verseKey}:${index}`;
        const word = wordStates.get(key);
        if (!word) return PENDING;
        return {
          status: effectiveWordStatus(word.status, noteKeys.has(key)),
          revealed: word.revealed,
          lastRecited: word.lastRecited,
          hinted: word.hinted,
        } satisfies RecitationPartDecoration;
      });

      if (parts.length === 1) {
        words.set(binding.layoutWordId, parts[0]);
      } else {
        words.set(binding.layoutWordId, {
          ...parts[0],
          lastRecited: parts.some((part) => part.lastRecited),
          parts: [parts[0], parts[1]] as [
            RecitationPartDecoration,
            RecitationPartDecoration,
          ],
        });
      }
    }

    const extraCounts = new Map<string, number>();
    for (const extra of extras) {
      const key = `${extra.location.surah}:${extra.location.ayah}`;
      extraCounts.set(key, (extraCounts.get(key) ?? 0) + 1);
    }

    const ayahStates = new Map<
      string,
      "current" | "complete" | "mistake" | "skipped"
    >();

    for (const ayah of expected) {
      const key = `${ayah.surah}:${ayah.ayah}`;
      const statuses = ayah.words.map((word) => {
        const state = wordStates.get(word.key);
        return state
          ? effectiveWordStatus(state.status, noteKeys.has(word.key))
          : "pending";
      });

      if (
        statuses.some((status) => status === "wrong" || status === "missed")
      ) {
        ayahStates.set(key, "mistake");
      } else if (statuses.every((status) => status === "correct")) {
        ayahStates.set(key, "complete");
      } else if (key === currentKey) {
        ayahStates.set(key, "current");
      }
    }

    return { words, ayahStates, extraCounts };
  }, [bindings, wordStates, expected, extras, currentKey, pronunciationNotes]);

  return (
    <div
      ref={containerRef}
      dir="rtl"
      className="grid w-full grid-cols-1 gap-8"
      style={{ overflowAnchor: "none" }}
    >
      {passage.pageNumbers.map((pageNumber) => (
        <QuranPageSlot
          key={pageNumber}
          pageNumber={pageNumber}
          estimatedHeight={620}
          scrollMarginTop="calc(88px + 1rem)"
          forceMount={pageNumber === initialPage}
        >
          <QuranPageRenderer
            fontSize={fontSize}
            lineHeight={lineHeight}
            pageNumber={pageNumber}
            filter={pageFilter}
            readOnly
            recitation={{
              words: decoration.words,
              inScopeWordIds: passage.inScopeWordIds,
              ayahStates: decoration.ayahStates,
              extraCounts: decoration.extraCounts,
              onWordActivate,
              onExtraActivate,
              overlay: <RecitationLineOverlay />,
            }}
          />
        </QuranPageSlot>
      ))}
    </div>
  );
}
