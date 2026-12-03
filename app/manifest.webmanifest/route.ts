import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  DEFAULT_PALETTE,
  VALID_PALETTE_MODES,
  type PaletteMode,
} from "@/utils/paletteEngine";
import {
  UI_PALETTE_COOKIE,
  UI_PALETTE_HUE_COOKIE,
  UI_THEME_COOKIE,
} from "@/lib/themeCookies";
import { buildManifest } from "@/lib/manifest";

export const dynamic = "force-dynamic";

function resolvePalette(value: string | undefined): PaletteMode {
  return VALID_PALETTE_MODES.includes(value as PaletteMode)
    ? (value as PaletteMode)
    : DEFAULT_PALETTE;
}

export async function GET() {
  const store = await cookies();
  const theme = store.get(UI_THEME_COOKIE)?.value === "dark" ? "dark" : "light";
  const palette = resolvePalette(store.get(UI_PALETTE_COOKIE)?.value);
  const storedHue = Number.parseInt(
    store.get(UI_PALETTE_HUE_COOKIE)?.value ?? "",
    10,
  );

  const manifest = buildManifest({
    theme,
    palette,
    hue: palette === "custom" && Number.isFinite(storedHue) ? storedHue : undefined,
  });

  return new NextResponse(JSON.stringify(manifest), {
    headers: {
      "content-type": "application/manifest+json",
      "cache-control": "no-store",
    },
  });
}
