"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import { resolveAzkarCategoryId } from "@/lib/services/azkar/categoryAliases";

interface AzkarItem {
  category: string;
  count: string;
  description: string;
  reference: string;
  content: string;
  number?: number;
}

interface FavoriteAzkarItem extends AzkarItem {
  categoryId: string;
}

interface FavoriteAzkarContextType {
  favoriteAzkar: FavoriteAzkarItem[];
  addFavoriteAzkar: (azkar: FavoriteAzkarItem) => void;
  removeFavoriteAzkar: (number: number, categoryId: string) => void;
  removeAllFavoriteAzkar: () => void;
}

const FavoriteAzkarContext = createContext<FavoriteAzkarContextType | undefined>(
  undefined,
);

export const FavoriteAzkarProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [favoriteAzkar, setFavoriteAzkar] = useState<FavoriteAzkarItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedFavorites = readJSON<FavoriteAzkarItem[]>(
      STORAGE_KEYS.favoriteAzkar,
      [],
    );
    const normalizedFavorites = Array.isArray(storedFavorites)
      ? storedFavorites.map((favorite) => ({
          ...favorite,
          categoryId: resolveAzkarCategoryId(
            favorite.categoryId ?? favorite.category,
          ),
        }))
      : [];
    setFavoriteAzkar(normalizedFavorites);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !isHydrated) return;
    writeJSON(STORAGE_KEYS.favoriteAzkar, favoriteAzkar);
  }, [favoriteAzkar, isHydrated]);

  const addFavoriteAzkar = (azkar: FavoriteAzkarItem) => {
    setFavoriteAzkar((prevFavorites) => [...prevFavorites, azkar]);
  };

  const removeFavoriteAzkar = (number: number, categoryId: string) => {
    setFavoriteAzkar((prevFavorites) =>
      prevFavorites.filter(
        (fav) => fav.number !== number || fav.categoryId !== categoryId,
      ),
    );
  };

  const removeAllFavoriteAzkar = () => {
    setFavoriteAzkar([]);
  };

  return (
    <FavoriteAzkarContext.Provider
      value={{
        favoriteAzkar,
        addFavoriteAzkar,
        removeFavoriteAzkar,
        removeAllFavoriteAzkar,
      }}
    >
      {children}
    </FavoriteAzkarContext.Provider>
  );
};

export const useFavoriteAzkar = () => {
  const context = useContext(FavoriteAzkarContext);
  if (context === undefined) {
    throw new Error("useFavoriteAzkar must be used within a FavoriteAzkarProvider");
  }
  return context;
};
