import {
  DEFAULT_PALETTE,
  DEFAULT_PALETTE_HUE,
  generateCSSVars,
  resolveHue,
  type PaletteMode,
} from "@/utils/paletteEngine";
import { SITE_NAME, siteDescription, siteTitle } from "@/lib/seo";

export type ManifestTheme = "light" | "dark";

export function manifestSystemBarColor(
  theme: ManifestTheme,
  palette: PaletteMode,
  hue?: number,
): string {
  const resolvedHue = resolveHue(palette, hue);
  const background = generateCSSVars(resolvedHue, theme === "dark")["--background"];
  return `hsl(${background})`;
}

export function buildManifest({
  theme = "dark",
  palette = DEFAULT_PALETTE,
  hue = DEFAULT_PALETTE_HUE,
}: {
  theme?: ManifestTheme;
  palette?: PaletteMode;
  hue?: number;
} = {}) {
  const systemBarColor = manifestSystemBarColor(theme, palette, hue);

  return {
    name: siteTitle("en") || SITE_NAME,
    short_name: SITE_NAME,
    description: siteDescription("en"),
    start_url: "/",
    display: "standalone",
    background_color: systemBarColor,
    theme_color: systemBarColor,
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
