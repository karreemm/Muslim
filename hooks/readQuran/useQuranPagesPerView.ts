"use client";

import { useCallback, useEffect, useState } from "react";

import {
  STORAGE_KEYS,
  onStorageChange,
  readString,
  writeString,
} from "@/lib/storage";

export type QuranPagesPerView = 1 | 2;

const DEFAULT_PAGES_PER_VIEW: QuranPagesPerView = 2;

function parsePagesPerView(value: string | null): QuranPagesPerView {
  return value === "1" ? 1 : DEFAULT_PAGES_PER_VIEW;
}

function applyDocumentPreference(value: QuranPagesPerView) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.quranPages = String(value);
}

/** Persisted desktop reader preference: one page or two pages per row. */
export function useQuranPagesPerView() {
  const [pagesPerView, setValue] = useState<QuranPagesPerView>(
    DEFAULT_PAGES_PER_VIEW,
  );

  useEffect(() => {
    const stored = parsePagesPerView(
      readString(STORAGE_KEYS.quranPagesPerView),
    );
    setValue(stored);
    applyDocumentPreference(stored);

    return onStorageChange(STORAGE_KEYS.quranPagesPerView, (value) => {
      const next = parsePagesPerView(value);
      setValue(next);
      applyDocumentPreference(next);
    });
  }, []);

  const setPagesPerView = useCallback((value: QuranPagesPerView) => {
    writeString(STORAGE_KEYS.quranPagesPerView, String(value));
    applyDocumentPreference(value);
    setValue(value);
  }, []);

  return { pagesPerView, setPagesPerView };
}
