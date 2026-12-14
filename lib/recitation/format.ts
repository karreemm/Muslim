import type { Locale } from "@/lib/i18n";

/** Arabic ayah-count agreement: 1 آية, 2 آيتان, 3–10 آيات, 11+ آية. */
export function ayahCountUnit(count: number, locale: Locale): string {
  if (locale !== "ar") return count === 1 ? "ayah" : "ayahs";
  if (count === 1) return "آية";
  if (count === 2) return "آيتان";
  if (count >= 3 && count <= 10) return "آيات";
  return "آية";
}
