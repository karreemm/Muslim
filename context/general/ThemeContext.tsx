"use client";

import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useState,
  useEffect,
  startTransition,
} from "react";
import { STORAGE_KEYS, readString, writeString } from "@/lib/storage";
import { writeThemeCookie } from "@/utils/themeColor";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  isHydrated: boolean;
}

export const ThemeContext = createContext<ThemeContextType | null>(null);

const ThemeContextProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const stored = readString(STORAGE_KEYS.theme) as Theme | "";

    let resolved: Theme = "light";

    if (stored === "dark" || stored === "light") {
      resolved = stored;
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      resolved = "dark";
    }

    setThemeState(resolved);
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    writeThemeCookie(resolved);

    setMounted(true);
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    const root = document.documentElement;

    writeString(STORAGE_KEYS.theme, newTheme);
    writeThemeCookie(newTheme);
    root.dataset.theme = newTheme;
    root.style.colorScheme = newTheme;

    startTransition(() => setThemeState(newTheme));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  if (!mounted) {
    return (
      <ThemeContext.Provider
        value={{
          theme: "light",
          setTheme: () => {},
          toggleTheme: () => {},
          isHydrated: false,
        }}
      >
        {children}
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isHydrated: true }}>
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeContextProvider;

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeContextProvider");
  return context;
};
