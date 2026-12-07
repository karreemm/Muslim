"use client";

import { useEffect } from "react";

import { usePalette } from "@/context/general/PaletteContext";
import { useTheme } from "@/context/general/ThemeContext";
import { generateCSSVars } from "@/utils/paletteEngine";
import { setThemeColorMeta } from "@/utils/themeColor";

/**
 * Keeps the browser/PWA `theme-color` in sync with the selected theme and
 * palette. The initial value is also written by ThemeScript before paint.
 */
export function ThemeColorSync() {
  const { theme, isHydrated: themeReady } = useTheme();
  const { hue, isHydrated: paletteReady } = usePalette();

  useEffect(() => {
    if (!themeReady || !paletteReady) return;

    const background = generateCSSVars(hue, theme === "dark")["--background"];
    setThemeColorMeta(`hsl(${background})`);
  }, [theme, hue, themeReady, paletteReady]);

  return null;
}
