"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import {
  advanceKhatmaPage,
  clampPercent,
  defaultKhatmaNames,
  saveKhatmaAyah,
} from "@/lib/khatmat";
import type {
  Khatma,
  KhatmaAnchor,
  KhatmaPagesPerView,
} from "@/types/khatma";

interface CreateKhatmaInput {
  nameAr?: string;
  nameEn?: string;
}

interface KhatmatContextValue {
  khatmas: Khatma[];
  latestKhatma: Khatma | null;
  isHydrated: boolean;
  getKhatma: (id: string) => Khatma | undefined;
  createKhatma: (input?: CreateKhatmaInput) => Khatma;
  advanceTo: (
    id: string,
    activePage: number,
    percent: number,
    pagesPerView: KhatmaPagesPerView,
  ) => void;
  saveAyah: (
    id: string,
    anchor: KhatmaAnchor,
    percent: number,
    pagesPerView: KhatmaPagesPerView,
  ) => void;
  renameKhatma: (
    id: string,
    input: { nameAr?: string; nameEn?: string },
  ) => void;
  removeKhatma: (id: string) => void;
  clearKhatmas: () => void;
}

const KhatmatContext = createContext<KhatmatContextValue | undefined>(
  undefined,
);

function createId(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject?.randomUUID) return cryptoObject.randomUUID();
  return `khatma-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidKhatma(value: unknown): value is Khatma {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Khatma>;
  return (
    typeof item.id === "string" &&
    typeof item.ordinal === "number" &&
    typeof item.nameAr === "string" &&
    typeof item.nameEn === "string" &&
    typeof item.page === "number" &&
    typeof item.percent === "number" &&
    typeof item.createdAt === "number" &&
    typeof item.updatedAt === "number"
  );
}

function normalizeKhatmas(value: unknown): Khatma[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isValidKhatma).map((item) => ({
    ...item,
    page: Math.max(1, Math.round(item.page)),
    percent: clampPercent(item.percent),
    anchor:
      item.anchor &&
      typeof item.anchor.page === "number" &&
      typeof item.anchor.surahNumber === "number" &&
      typeof item.anchor.ayahNumber === "number"
        ? item.anchor
        : undefined,
  }));
}

export function KhatmatProvider({ children }: { children: React.ReactNode }) {
  const [khatmas, setKhatmas] = useState<Khatma[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const stored = readJSON<unknown>(STORAGE_KEYS.khatmat, []);
    setKhatmas(normalizeKhatmas(stored));
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !isHydrated) return;
    writeJSON(STORAGE_KEYS.khatmat, khatmas);
  }, [khatmas, isHydrated]);

  const getKhatma = useCallback(
    (id: string) => khatmas.find((khatma) => khatma.id === id),
    [khatmas],
  );

  const createKhatma = useCallback(
    (input?: CreateKhatmaInput): Khatma => {
      const ordinal =
        khatmas.reduce((max, item) => Math.max(max, item.ordinal), 0) + 1;
      const defaults = defaultKhatmaNames(ordinal);
      const now = Date.now();
      const khatma: Khatma = {
        id: createId(),
        ordinal,
        nameAr: input?.nameAr?.trim() || defaults.nameAr,
        nameEn: input?.nameEn?.trim() || defaults.nameEn,
        page: 1,
        percent: 0,
        createdAt: now,
        updatedAt: now,
      };
      setKhatmas((previous) => [...previous, khatma]);
      return khatma;
    },
    [khatmas],
  );

  const advanceTo = useCallback(
    (
      id: string,
      activePage: number,
      percent: number,
      pagesPerView: KhatmaPagesPerView,
    ) => {
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          const updated = advanceKhatmaPage(
            khatma,
            activePage,
            percent,
            pagesPerView,
          );
          if (updated !== khatma) changed = true;
          return updated;
        });
        return changed ? next : previous;
      });
    },
    [],
  );

  const saveAyah = useCallback(
    (
      id: string,
      anchor: KhatmaAnchor,
      percent: number,
      pagesPerView: KhatmaPagesPerView,
    ) => {
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          const updated = saveKhatmaAyah(
            khatma,
            anchor,
            percent,
            pagesPerView,
          );
          if (updated !== khatma) changed = true;
          return updated;
        });
        return changed ? next : previous;
      });
    },
    [],
  );

  const renameKhatma = useCallback(
    (id: string, input: { nameAr?: string; nameEn?: string }) => {
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          const defaults = defaultKhatmaNames(khatma.ordinal);
          const nameAr = input.nameAr?.trim() || khatma.nameAr || defaults.nameAr;
          const nameEn = input.nameEn?.trim() || khatma.nameEn || defaults.nameEn;
          if (nameAr === khatma.nameAr && nameEn === khatma.nameEn) {
            return khatma;
          }
          changed = true;
          // Renaming is metadata only: it must not change which khatma is the
          // most recently read one used by "Continue latest".
          return { ...khatma, nameAr, nameEn };
        });
        return changed ? next : previous;
      });
    },
    [],
  );

  const removeKhatma = useCallback((id: string) => {
    setKhatmas((previous) => previous.filter((khatma) => khatma.id !== id));
  }, []);

  const clearKhatmas = useCallback(() => {
    setKhatmas([]);
  }, []);

  const latestKhatma = useMemo(() => {
    if (khatmas.length === 0) return null;
    return khatmas.reduce((latest, item) =>
      item.updatedAt > latest.updatedAt ? item : latest,
    );
  }, [khatmas]);

  const value = useMemo<KhatmatContextValue>(
    () => ({
      khatmas,
      latestKhatma,
      isHydrated,
      getKhatma,
      createKhatma,
      advanceTo,
      saveAyah,
      renameKhatma,
      removeKhatma,
      clearKhatmas,
    }),
    [
      khatmas,
      latestKhatma,
      isHydrated,
      getKhatma,
      createKhatma,
      advanceTo,
      saveAyah,
      renameKhatma,
      removeKhatma,
      clearKhatmas,
    ],
  );

  return (
    <KhatmatContext.Provider value={value}>
      {children}
    </KhatmatContext.Provider>
  );
}

export function useKhatmat(): KhatmatContextValue {
  const context = useContext(KhatmatContext);
  if (!context) {
    throw new Error("useKhatmat must be used within a KhatmatProvider");
  }
  return context;
}
