"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { fetchSavedTafsirText } from "@/lib/offline/savedContent";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";

export interface SavedTafsirItem {
  bookSlug: string;
  bookId: number;
  surahNumber: number;
  ayahNumber: number;
  savedAt: number;
  preview?: string;
  text?: string;
}

interface SavedTafsirContextProps {
  savedTafsir: SavedTafsirItem[];
  saveTafsir: (item: SavedTafsirItem) => void;
  clearSavedTafsir: () => void;
  removeTafsir: (item: Pick<SavedTafsirItem, "bookSlug" | "surahNumber" | "ayahNumber">) => void;
  isTafsirSaved: (bookSlug: string, surahNumber: number, ayahNumber: number) => boolean;
}

const SavedTafsirContext = createContext<SavedTafsirContextProps | undefined>(
  undefined,
);

function savedTafsirKey(item: Pick<SavedTafsirItem, "bookSlug" | "surahNumber" | "ayahNumber">) {
  return `${item.bookSlug}:${item.surahNumber}:${item.ayahNumber}`;
}

function isSavedTafsirItem(value: unknown): value is SavedTafsirItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SavedTafsirItem>;
  return (
    typeof item.bookSlug === "string" &&
    item.bookSlug.length > 0 &&
    typeof item.bookId === "number" &&
    Number.isFinite(item.bookId) &&
    typeof item.surahNumber === "number" &&
    Number.isInteger(item.surahNumber) &&
    item.surahNumber >= 1 &&
    item.surahNumber <= 114 &&
    typeof item.ayahNumber === "number" &&
    Number.isInteger(item.ayahNumber) &&
    item.ayahNumber >= 1 &&
    typeof item.savedAt === "number" &&
    Number.isFinite(item.savedAt) &&
    (item.text === undefined || typeof item.text === "string")
  );
}

export const SavedTafsirProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [savedTafsir, setSavedTafsir] = useState<SavedTafsirItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const enrichingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const saved = readJSON<SavedTafsirItem[]>(STORAGE_KEYS.savedTafsir, []);
    if (!Array.isArray(saved)) {
      setIsHydrated(true);
      return;
    }

    const unique = new Map<string, SavedTafsirItem>();
    for (const item of saved) {
      if (!isSavedTafsirItem(item)) continue;
      const key = savedTafsirKey(item);
      unique.delete(key);
      unique.set(key, item);
    }

    setSavedTafsir([...unique.values()]);
    setIsHydrated(true);
  }, []);

  const saveTafsir = (item: SavedTafsirItem) => {
    if (!isSavedTafsirItem(item)) return;
    const key = savedTafsirKey(item);
    setSavedTafsir((prev) => {
      const exists = prev.some((entry) => savedTafsirKey(entry) === key);
      if (exists) return prev;
      return [...prev, item];
    });
  };

  const clearSavedTafsir = () => {
    setSavedTafsir([]);
  };

  const removeTafsir = (
    item: Pick<SavedTafsirItem, "bookSlug" | "surahNumber" | "ayahNumber">,
  ) => {
    const key = savedTafsirKey(item);
    setSavedTafsir((prev) =>
      prev.filter((entry) => savedTafsirKey(entry) !== key),
    );
  };

  const isTafsirSaved = (
    bookSlug: string,
    surahNumber: number,
    ayahNumber: number,
  ) =>
    savedTafsir.some(
      (entry) =>
        entry.bookSlug === bookSlug &&
        entry.surahNumber === surahNumber &&
        entry.ayahNumber === ayahNumber,
    );

  useEffect(() => {
    if (typeof window === "undefined" || !isHydrated) return;
    writeJSON(STORAGE_KEYS.savedTafsir, savedTafsir);
  }, [savedTafsir, isHydrated]);

  // Legacy saved tafsir items only have a preview. Fetch their full text on
  // the next online visit so they open offline afterwards.
  useEffect(() => {
    if (!isHydrated || typeof window === "undefined") return;
    let cancelled = false;

    const enrichMissingText = async () => {
      if (enrichingRef.current) return;
      if (navigator.onLine === false) return;
      const missing = savedTafsir.filter((item) => !item.text);
      if (missing.length === 0) return;

      enrichingRef.current = true;
      try {
        const updates = new Map<string, string>();
        for (const item of missing) {
          if (cancelled) break;
          const text = await fetchSavedTafsirText(
            item.bookId,
            item.surahNumber,
            item.ayahNumber,
          );
          if (text) updates.set(savedTafsirKey(item), text);
        }
        if (updates.size > 0 && !cancelled) {
          setSavedTafsir((previous) =>
            previous.map((item) => {
              if (item.text) return item;
              const text = updates.get(savedTafsirKey(item));
              if (!text) return item;
              return {
                ...item,
                text,
                preview: item.preview ?? text.trim().slice(0, 180),
              };
            }),
          );
        }
      } finally {
        enrichingRef.current = false;
      }
    };

    void enrichMissingText();
    const handleOnline = () => {
      void enrichMissingText();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
    };
  }, [savedTafsir, isHydrated]);

  return (
    <SavedTafsirContext.Provider
      value={{
        savedTafsir,
        saveTafsir,
        clearSavedTafsir,
        removeTafsir,
        isTafsirSaved,
      }}
    >
      {children}
    </SavedTafsirContext.Provider>
  );
};

export const useSavedTafsir = () => {
  const context = useContext(SavedTafsirContext);
  if (!context) {
    throw new Error("useSavedTafsir must be used within a SavedTafsirProvider");
  }
  return context;
};
