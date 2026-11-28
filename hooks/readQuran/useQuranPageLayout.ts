"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { filterQuranPage, loadQuranPage } from "@/lib/quranLayout/client";
import type {
  QuranPageFilter,
  QuranPageLayout,
} from "@/lib/quranLayout/types";

type LayoutStatus = "idle" | "loading" | "ready" | "error";

export const useQuranPageLayout = (
  pageNumber: number | undefined,
  filter: QuranPageFilter,
) => {
  const [page, setPage] = useState<QuranPageLayout | null>(null);
  const [status, setStatus] = useState<LayoutStatus>(
    pageNumber ? "loading" : "idle",
  );
  const [error, setError] = useState<Error | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!pageNumber) {
      setPage(null);
      setStatus("idle");
      setError(null);
      return;
    }

    let cancelled = false;
    setPage(null);
    setStatus("loading");
    setError(null);

    loadQuranPage(pageNumber)
      .then((loaded) => {
        if (cancelled) return;
        setPage(loaded);
        setStatus("ready");
      })
      .catch((loadError) => {
        if (cancelled) return;
        setError(
          loadError instanceof Error
            ? loadError
            : new Error(`Failed to load Quran page ${pageNumber}`),
        );
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [pageNumber, reloadKey]);

  const filtered = useMemo(
    () => (page ? filterQuranPage(page, filter) : null),
    [page, filter],
  );

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  return {
    page,
    filtered,
    status,
    error,
    reload,
  };
};
