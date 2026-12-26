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
import {
  buildWirdDayRecord,
  compareAyahPositions,
  createKhatmaWird,
  getLocalDateKey,
  getWirdTarget,
  isSameAyahPosition,
  isValidAyahPosition,
  isValidWirdAmount,
  isWirdUnit,
  parseDateKey,
} from "@/lib/wird/wird";
import type {
  AyahPosition,
  Khatma,
  KhatmaAnchor,
  KhatmaPagesPerView,
  KhatmaWird,
  WirdDayRecord,
  WirdUnit,
} from "@/types/khatma";
import { primeLocalizedOfflineRoute } from "@/lib/offline/serviceWorker";

export interface WirdInput {
  enabled: boolean;
  unit: WirdUnit;
  amount: number;
}

interface CreateKhatmaInput {
  nameAr?: string;
  nameEn?: string;
  wird?: WirdInput;
}

interface UpdateKhatmaInput {
  nameAr?: string;
  nameEn?: string;
  wird?: WirdInput;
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
    dateKey?: string,
  ) => void;
  recordReadingPosition: (
    id: string,
    position: AyahPosition,
    dateKey: string,
  ) => void;
  ensureWirdDay: (id: string, dateKey: string) => void;
  completeWirdDay: (id: string, dateKey: string) => void;
  renameKhatma: (
    id: string,
    input: { nameAr?: string; nameEn?: string },
  ) => void;
  updateKhatma: (id: string, input: UpdateKhatmaInput) => void;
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

function normalizePosition(value: unknown): AyahPosition | undefined {
  if (!value || typeof value !== "object") return undefined;
  const position = value as Partial<AyahPosition>;
  if (
    typeof position.page !== "number" ||
    typeof position.surahNumber !== "number" ||
    typeof position.ayahNumber !== "number"
  ) {
    return undefined;
  }
  const normalized: AyahPosition = {
    page: Math.round(position.page),
    surahNumber: Math.round(position.surahNumber),
    ayahNumber: Math.round(position.ayahNumber),
  };
  return isValidAyahPosition(normalized) ? normalized : undefined;
}

function normalizeDayRecord(
  value: unknown,
  dateKey: string,
): WirdDayRecord | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<WirdDayRecord>;
  const start = normalizePosition(item.start);
  const end = normalizePosition(item.end);
  if (!start || !end) return null;
  return {
    dateKey,
    start,
    end,
    completed: item.completed === true,
    latest: normalizePosition(item.latest),
  };
}

function normalizeWird(value: unknown): KhatmaWird | undefined {
  if (!value || typeof value !== "object") return undefined;
  const item = value as Partial<KhatmaWird>;
  if (
    typeof item.unit !== "string" ||
    !isWirdUnit(item.unit) ||
    typeof item.amount !== "number" ||
    !isValidWirdAmount(item.unit, item.amount) ||
    typeof item.startDate !== "string" ||
    !parseDateKey(item.startDate)
  ) {
    return undefined;
  }

  const days: Record<string, WirdDayRecord> = {};
  if (item.days && typeof item.days === "object") {
    for (const [dateKey, rawDay] of Object.entries(item.days)) {
      if (!parseDateKey(dateKey)) continue;
      const day = normalizeDayRecord(rawDay, dateKey);
      if (day) days[dateKey] = day;
    }
  }

  return {
    enabled: item.enabled !== false,
    unit: item.unit,
    amount: item.amount,
    startDate: item.startDate,
    days,
  };
}

function normalizeKhatmas(value: unknown): Khatma[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isValidKhatma).map((item) => ({
    ...item,
    page: Math.max(1, Math.round(item.page)),
    percent: clampPercent(item.percent),
    anchor: normalizePosition(item.anchor),
    wird: normalizeWird(item.wird),
  }));
}

function applyDayLatest(
  khatma: Khatma,
  dateKey: string,
  position: AyahPosition,
): Khatma {
  const wird = khatma.wird;
  if (!wird?.enabled) return khatma;
  const day = wird.days[dateKey];
  if (!day || day.completed) return khatma;

  const currentLatest = normalizePosition(day.latest);
  if (currentLatest && compareAyahPositions(position, currentLatest) <= 0) {
    return khatma;
  }

  return {
    ...khatma,
    wird: {
      ...wird,
      days: {
        ...wird.days,
        [dateKey]: {
          ...day,
          latest: position,
        },
      },
    },
  };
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
      const wirdInput = input?.wird;
      const khatma: Khatma = {
        id: createId(),
        ordinal,
        nameAr: input?.nameAr?.trim() || defaults.nameAr,
        nameEn: input?.nameEn?.trim() || defaults.nameEn,
        page: 1,
        percent: 0,
        ...(wirdInput?.enabled &&
        isValidWirdAmount(wirdInput.unit, wirdInput.amount)
          ? {
              wird: createKhatmaWird(
                wirdInput.unit,
                wirdInput.amount,
                getLocalDateKey(),
              ),
            }
          : {}),
        createdAt: now,
        updatedAt: now,
      };
      setKhatmas((previous) => [...previous, khatma]);
      void primeLocalizedOfflineRoute(`/read-quran/khatma/${khatma.id}`);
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

  const recordReadingPosition = useCallback(
    (id: string, position: AyahPosition, dateKey: string) => {
      if (!isValidAyahPosition(position)) return;
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          let updated = khatma;
          const currentAnchor = normalizePosition(khatma.anchor);

          if (
            !currentAnchor ||
            compareAyahPositions(position, currentAnchor) >= 0
          ) {
            if (!isSameAyahPosition(position, currentAnchor)) {
              updated = { ...updated, anchor: position };
            }
          }

          updated = applyDayLatest(updated, dateKey, position);

          if (updated === khatma) return khatma;
          changed = true;
          return { ...updated, updatedAt: Date.now() };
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
      dateKey?: string,
    ) => {
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          let updated = saveKhatmaAyah(
            khatma,
            anchor,
            percent,
            pagesPerView,
          );
          if (updated !== khatma) {
            if (dateKey) {
              updated = applyDayLatest(updated, dateKey, anchor);
            }
            changed = true;
          }
          return updated;
        });
        return changed ? next : previous;
      });
    },
    [],
  );

  const ensureWirdDay = useCallback((id: string, dateKey: string) => {
    if (!parseDateKey(dateKey)) return;
    setKhatmas((previous) => {
      let changed = false;
      const next = previous.map((khatma) => {
        if (khatma.id !== id) return khatma;
        const wird = khatma.wird;
        if (!wird?.enabled || wird.days?.[dateKey]) return khatma;
        const record = buildWirdDayRecord(khatma, dateKey);
        if (!record) return khatma;
        changed = true;
        return {
          ...khatma,
          wird: {
            ...wird,
            days: {
              ...wird.days,
              [dateKey]: record,
            },
          },
        };
      });
      return changed ? next : previous;
    });
  }, []);

  const completeWirdDay = useCallback((id: string, dateKey: string) => {
    if (!parseDateKey(dateKey)) return;
    setKhatmas((previous) => {
      let changed = false;
      const next = previous.map((khatma) => {
        if (khatma.id !== id) return khatma;
        const wird = khatma.wird;
        if (!wird?.enabled) return khatma;
        const existing =
          wird.days?.[dateKey] ?? buildWirdDayRecord(khatma, dateKey);
        if (!existing || existing.completed) return khatma;
        changed = true;
        return {
          ...khatma,
          wird: {
            ...wird,
            days: {
              ...wird.days,
              [dateKey]: {
                ...existing,
                completed: true,
                latest: existing.latest ?? existing.end,
              },
            },
          },
          updatedAt: Date.now(),
        };
      });
      return changed ? next : previous;
    });
  }, []);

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

  const updateKhatma = useCallback(
    (id: string, input: UpdateKhatmaInput) => {
      const todayKey = getLocalDateKey();
      setKhatmas((previous) => {
        let changed = false;
        const next = previous.map((khatma) => {
          if (khatma.id !== id) return khatma;
          const defaults = defaultKhatmaNames(khatma.ordinal);
          const nameAr =
            input.nameAr !== undefined
              ? input.nameAr.trim() || khatma.nameAr || defaults.nameAr
              : khatma.nameAr;
          const nameEn =
            input.nameEn !== undefined
              ? input.nameEn.trim() || khatma.nameEn || defaults.nameEn
              : khatma.nameEn;

          let nextWird = khatma.wird;
          const wirdInput = input.wird;

          if (wirdInput) {
            if (!wirdInput.enabled) {
              if (khatma.wird && khatma.wird.enabled) {
                nextWird = { ...khatma.wird, enabled: false };
              }
            } else if (
              isValidWirdAmount(wirdInput.unit, wirdInput.amount)
            ) {
              const current = khatma.wird;
              const unit = wirdInput.unit;
              const amount = wirdInput.amount;

              if (!current) {
                nextWird = createKhatmaWird(unit, amount, todayKey);
              } else {
                const configChanged =
                  !current.enabled ||
                  current.unit !== unit ||
                  current.amount !== amount;

                if (configChanged) {
                  const days = { ...current.days };
                  const todayRecord = days[todayKey];

                  if (todayRecord && !todayRecord.completed) {
                    const start =
                      normalizePosition(khatma.anchor) ??
                      normalizePosition(todayRecord.latest) ??
                      todayRecord.start;
                    const target = getWirdTarget(start, unit, amount);
                    if (target) {
                      days[todayKey] = {
                        dateKey: todayKey,
                        start: target.start,
                        end: target.end,
                        completed: false,
                        latest: target.start,
                      };
                    }
                  }

                  nextWird = {
                    ...current,
                    enabled: true,
                    unit,
                    amount,
                    startDate: current.startDate || todayKey,
                    days,
                  };
                }
              }
            }
          }

          const wirdChanged = nextWird !== khatma.wird;
          const namesChanged =
            nameAr !== khatma.nameAr || nameEn !== khatma.nameEn;

          if (!namesChanged && !wirdChanged) return khatma;
          changed = true;
          return {
            ...khatma,
            nameAr,
            nameEn,
            wird: nextWird,
          };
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
      recordReadingPosition,
      ensureWirdDay,
      completeWirdDay,
      renameKhatma,
      updateKhatma,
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
      recordReadingPosition,
      ensureWirdDay,
      completeWirdDay,
      renameKhatma,
      updateKhatma,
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
