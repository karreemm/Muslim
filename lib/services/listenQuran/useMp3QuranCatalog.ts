"use client";

import { useEffect, useState } from "react";
import {
  MP3QURAN_CATALOG_PATH,
  type Mp3QuranCatalog,
} from "./mp3quran";

let catalogPromise: Promise<Mp3QuranCatalog> | null = null;

export function loadMp3QuranCatalog(): Promise<Mp3QuranCatalog> {
  if (!catalogPromise) {
    catalogPromise = fetch(MP3QURAN_CATALOG_PATH, { cache: "force-cache" })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Catalogue request failed: ${response.status}`);
        }
        return response.json() as Promise<Mp3QuranCatalog>;
      })
      .catch((error) => {
        catalogPromise = null;
        throw error;
      });
  }
  return catalogPromise;
}

export function useMp3QuranCatalog(initialCatalog?: Mp3QuranCatalog | null) {
  const [catalog, setCatalog] = useState<Mp3QuranCatalog | null>(
    initialCatalog ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (catalog) return;

    let cancelled = false;
    loadMp3QuranCatalog()
      .then((data) => {
        if (!cancelled) setCatalog(data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Catalogue failed");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [catalog]);

  return { catalog, loading: !catalog && !error, error };
}
