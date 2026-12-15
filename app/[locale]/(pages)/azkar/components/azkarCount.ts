type Translate = (
  key: string,
  params?: Record<string, string | number>,
) => string;

export function getAzkarCountLabel(
  t: Translate,
  language: string,
  count: number,
): string {
  if (language === "ar") {
    if (count === 2) return t("azkar.azkarCountTwo", { count });
    if (count >= 3 && count <= 10) {
      return t("azkar.azkarCountFew", { count });
    }
    if (count > 10) return t("azkar.azkarCountMany", { count });
    return t("azkar.azkarCountOne", { count });
  }

  if (count === 1) return t("azkar.azkarCountOne", { count });
  return t("azkar.azkarCountMany", { count });
}
