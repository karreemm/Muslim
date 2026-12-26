"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { fetchSavedHadithText } from "@/lib/offline/savedContent";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";

export interface FavoriteHadith {
  text: string;
  textEn?: string;
  narratorEn?: string;
  status?: string;
  nameAr: string | null;
  nameEn: string | null;
  numberAr: string | null;
  numberEn: number;
  bookId: string | null;
  chapterId?: string | null;
}

interface FavoriteHadithsContextProps {
  favoriteHadiths: FavoriteHadith[];
  addFavoriteHadith: (hadith: FavoriteHadith) => void;
  removeFavoriteHadith: (numberEn: number, bookId: string | null) => void;
  removeAllFavoriteHadiths: () => void;
}

const FavoriteHadithsContext = createContext<
  FavoriteHadithsContextProps | undefined
>(undefined);

function hadithKey(hadith: Pick<FavoriteHadith, "bookId" | "numberEn">) {
  return `${hadith.bookId ?? ""}:${hadith.numberEn}`;
}

export const FavoriteHadithsProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [favoriteHadiths, setFavoriteHadiths] = useState<FavoriteHadith[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const enrichingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedFavorites = readJSON<FavoriteHadith[]>(
      STORAGE_KEYS.favoriteHadiths,
      [],
    );
    setFavoriteHadiths(
      Array.isArray(storedFavorites) ? storedFavorites : [],
    );
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !isHydrated) return;
    writeJSON(STORAGE_KEYS.favoriteHadiths, favoriteHadiths);
  }, [favoriteHadiths, isHydrated]);

  // Items saved before offline snapshots existed get their full text on the
  // next online visit so they open offline afterwards.
  useEffect(() => {
    if (!isHydrated || typeof window === "undefined") return;
    let cancelled = false;

    const enrichMissingText = async () => {
      if (enrichingRef.current) return;
      if (navigator.onLine === false) return;
      const missing = favoriteHadiths.filter(
        (item) =>
          !item.textEn &&
          typeof item.bookId === "string" &&
          item.bookId.length > 0 &&
          Number.isInteger(item.numberEn) &&
          item.numberEn > 0,
      );
      if (missing.length === 0) return;

      enrichingRef.current = true;
      try {
        const updates = new Map<
          string,
          Pick<FavoriteHadith, "text" | "textEn" | "narratorEn" | "status">
        >();
        for (const item of missing) {
          if (cancelled) break;
          const snapshot = await fetchSavedHadithText(
            item.bookId as string,
            item.numberEn,
          );
          if (!snapshot) continue;
          updates.set(hadithKey(item), {
            text: item.text || snapshot.textAr,
            ...(snapshot.textEn ? { textEn: snapshot.textEn } : {}),
            ...(snapshot.narratorEn
              ? { narratorEn: snapshot.narratorEn }
              : {}),
            ...(snapshot.status ? { status: snapshot.status } : {}),
          });
        }
        if (updates.size > 0 && !cancelled) {
          setFavoriteHadiths((previous) =>
            previous.map((item) => {
              const update = updates.get(hadithKey(item));
              if (!update) return item;
              return {
                ...item,
                text: item.text || update.text,
                ...(update.textEn && !item.textEn
                  ? { textEn: update.textEn }
                  : {}),
                ...(update.narratorEn && !item.narratorEn
                  ? { narratorEn: update.narratorEn }
                  : {}),
                ...(update.status && !item.status
                  ? { status: update.status }
                  : {}),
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
  }, [favoriteHadiths, isHydrated]);

  const addFavoriteHadith = (hadith: FavoriteHadith) => {
    setFavoriteHadiths((prev) => [...prev, hadith]);
  };

  const removeFavoriteHadith = (numberEn: number, bookId: string | null) => {
    setFavoriteHadiths((prev) =>
      prev.filter(
        (hadith) =>
          hadith.numberEn !== numberEn || hadith.bookId !== bookId,
      ),
    );
  };

  const removeAllFavoriteHadiths = () => {
    setFavoriteHadiths([]);
  };

  return (
    <FavoriteHadithsContext.Provider
      value={{
        favoriteHadiths,
        addFavoriteHadith,
        removeFavoriteHadith,
        removeAllFavoriteHadiths,
      }}
    >
      {children}
    </FavoriteHadithsContext.Provider>
  );
};

export const useFavoriteHadiths = () => {
  const context = useContext(FavoriteHadithsContext);
  if (context === undefined) {
    throw new Error(
      "useFavoriteHadiths must be used within a FavoriteHadithsProvider",
    );
  }
  return context;
};
