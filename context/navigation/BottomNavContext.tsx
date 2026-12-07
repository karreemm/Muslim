"use client";

import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  BOTTOM_NAV_MAX,
  BOTTOM_NAV_MIN,
  DEFAULT_BOTTOM_NAV_IDS,
  type NavDestinationId,
} from "@/constants/navigation";
import { readBottomNav, sanitizeBottomNav, writeBottomNav } from "@/lib/bottomNav";
import { STORAGE_KEYS, onStorageChange } from "@/lib/storage";

interface BottomNavContextValue {
  items: NavDestinationId[];
  isHydrated: boolean;
  add: (id: NavDestinationId) => boolean;
  remove: (id: NavDestinationId) => boolean;
  move: (from: number, to: number) => void;
  reset: () => void;
}

const BottomNavContext = createContext<BottomNavContextValue | null>(null);

export function BottomNavProvider({ children }: { children: ReactNode }) {
  // The default keeps the server render and the first client render identical.
  const [items, setItems] = useState<NavDestinationId[]>([
    ...DEFAULT_BOTTOM_NAV_IDS,
  ]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setItems(readBottomNav());
    setIsHydrated(true);

    return onStorageChange(STORAGE_KEYS.bottomNav, () => {
      setItems(readBottomNav());
    });
  }, []);

  const commit = useCallback((next: readonly NavDestinationId[]) => {
    const clean = sanitizeBottomNav(next);
    writeBottomNav(clean);
    setItems(clean);
  }, []);

  const add = useCallback(
    (id: NavDestinationId) => {
      if (items.length >= BOTTOM_NAV_MAX || items.includes(id)) return false;
      commit([...items, id]);
      return true;
    },
    [commit, items],
  );

  const remove = useCallback(
    (id: NavDestinationId) => {
      if (id === "home") return false;
      if (items.length <= BOTTOM_NAV_MIN || !items.includes(id)) return false;
      commit(items.filter((item) => item !== id));
      return true;
    },
    [commit, items],
  );

  const move = useCallback(
    (from: number, to: number) => {
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= items.length ||
        to >= items.length
      ) {
        return;
      }

      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      commit(next);
    },
    [commit, items],
  );

  const reset = useCallback(() => {
    commit(DEFAULT_BOTTOM_NAV_IDS);
  }, [commit]);

  const value = useMemo(
    () => ({ items, isHydrated, add, remove, move, reset }),
    [items, isHydrated, add, remove, move, reset],
  );

  return (
    <BottomNavContext.Provider value={value}>{children}</BottomNavContext.Provider>
  );
}

export function useBottomNav() {
  const context = useContext(BottomNavContext);
  if (!context) {
    throw new Error("useBottomNav must be used within BottomNavProvider");
  }
  return context;
}
