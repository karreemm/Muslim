"use client";

import { useEffect, useState } from "react";
import { loadQuranLayoutIndex } from "@/lib/quranLayout/client";
import type { QuranLayoutIndex } from "@/lib/quranLayout/types";

export const useQuranLayoutIndex = () => {
  const [index, setIndex] = useState<QuranLayoutIndex | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadQuranLayoutIndex()
      .then((loaded) => {
        if (!cancelled) setIndex(loaded);
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError
              : new Error("Failed to load the Quran layout index"),
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return {
    index,
    loading: !index && !error,
    error,
  };
};
