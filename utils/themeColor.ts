import {
  UI_PALETTE_COOKIE,
  UI_PALETTE_HUE_COOKIE,
  UI_THEME_COOKIE,
} from "@/lib/themeCookies";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

export function writeThemeCookie(theme: "light" | "dark") {
  writeCookie(UI_THEME_COOKIE, theme);
}

export function writePaletteCookies(
  palette: string,
  hue: number,
) {
  writeCookie(UI_PALETTE_COOKIE, palette);
  writeCookie(UI_PALETTE_HUE_COOKIE, String(hue));
}

export function setThemeColorMeta(color: string) {
  if (typeof document === "undefined") return;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }

  meta.content = color;
}
