"use client";

import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEYS, onStorageChange, readJSON, writeJSON } from "@/lib/storage";

const KEY = STORAGE_KEYS.starredListenEditions;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * Starred Listen editions. The id is the edition (reciter + moshaf), so the
 * same reciter can be starred once per rewaya/style.
 */
export function useStarredEditions() {
  const [starredIds, setStarredIds] = useState<string[]>([]);

  useEffect(() => {
    setStarredIds(readJSON<string[]>(KEY, [], isStringArray));

    return onStorageChange(KEY, (value) => {
      if (!value) {
        setStarredIds([]);
        return;
      }
      try {
        const parsed: unknown = JSON.parse(value);
        if (isStringArray(parsed)) setStarredIds(parsed);
      } catch {
        // Ignore malformed values from other tabs.
      }
    });
  }, []);

  const toggleStar = useCallback((editionId: string) => {
    setStarredIds((current) => {
      const next = current.includes(editionId)
        ? current.filter((id) => id !== editionId)
        : [editionId, ...current];
      writeJSON(KEY, next);
      return next;
    });
  }, []);

  const isStarred = useCallback(
    (editionId: string) => starredIds.includes(editionId),
    [starredIds],
  );

  return { starredIds, toggleStar, isStarred };
}
