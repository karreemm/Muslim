export const LEGACY_AZKAR_CATEGORY_ALIASES: Record<string, string> = {
  morning_azkar: "27",
  evening_azkar: "27",
  post_salah_azkar: "25",
  tasbeeh: "tasabih",
  sleep_azkar: "28",
  wake_up_azkar: "1",
  quranic_duas: "quran_duas",
  prophets_duas: "prophets_duas",
  "أذكار الصباح": "27",
  "أذكار المساء": "27",
  "أذكار بعد السلام من الصلاة المفروضة": "25",
  "تسابيح": "tasabih",
  "أذكار النوم": "28",
  "أذكار الاستيقاظ": "1",
  "أدعية قرآنية": "quran_duas",
  "أدعية الأنبياء": "prophets_duas",
};

export function resolveAzkarCategoryId(categoryId: string): string {
  const trimmed = String(categoryId ?? "").trim();
  return LEGACY_AZKAR_CATEGORY_ALIASES[trimmed] ?? trimmed;
}
