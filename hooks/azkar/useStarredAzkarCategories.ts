"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_STARRED_AZKAR_CATEGORY_IDS } from "@/constants/azkarData";
import { STORAGE_KEYS, onStorageChange, readJSON, writeJSON } from "@/lib/storage";

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

export function useStarredAzkarCategories() {
  const [starredIds, setStarredIds] = useState<string[]>([
    ...DEFAULT_STARRED_AZKAR_CATEGORY_IDS,
  ]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const stored = readJSON<string[]>(
      STORAGE_KEYS.starredAzkarCategories,
      [...DEFAULT_STARRED_AZKAR_CATEGORY_IDS],
      isStringArray,
    );
    setStarredIds(stored);
    setIsHydrated(true);
    return onStorageChange(STORAGE_KEYS.starredAzkarCategories, (value) => {
      if (!value) return;
      try {
        const parsed = JSON.parse(value);
        if (isStringArray(parsed)) setStarredIds(parsed);
      } catch {
        // Ignore malformed cross-tab updates.
      }
    });
  }, []);

  const toggleStar = useCallback((categoryId: string) => {
    setStarredIds((current) =>
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId],
    );
  }, []);

  const isStarred = useCallback(
    (categoryId: string) => starredIds.includes(categoryId),
    [starredIds],
  );

  useEffect(() => {
    if (isHydrated) {
      writeJSON(STORAGE_KEYS.starredAzkarCategories, starredIds);
    }
  }, [isHydrated, starredIds]);

  return { starredIds, isStarred, toggleStar, isHydrated };
}
