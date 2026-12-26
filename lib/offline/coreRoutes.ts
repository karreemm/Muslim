import { RECITATION_ENABLED } from "@/lib/recitation/constants";

/**
 * Entry pages cached for the installed app's core offline set. Azkar parent
 * and category URLs are served offline from the cached `/azkar` page (see
 * AzkarPage routing and the service-worker fallback), so they are not listed
 * here and online URLs/SEO stay unchanged.
 */
export function coreOfflineRoutes(locale: "ar" | "en"): string[] {
  const base = `/${locale}`;
  const routes = [
    base,
    `${base}/prayer-times`,
    `${base}/qibla`,
    `${base}/tasbeeh`,
    `${base}/azkar`,
    `${base}/names-of-allah`,
    `${base}/search-ayah`,
    `${base}/saved-ayahs`,
    `${base}/favourites`,
    `${base}/khatmat`,
    `${base}/my-tafsir`,
    `${base}/generate-ayah-image`,
    `${base}/read-quran`,
    `${base}/listen-quran`,
    `${base}/read-hadith`,
    `${base}/read-tafsir`,
    `${base}/radios`,
    `${base}/sadaqa-garya`,
    `${base}/sadaqat`,
    `${base}/about`,
    `${base}/privacy`,
    `${base}/sources`,
    `${base}/more`,
  ];

  if (RECITATION_ENABLED) {
    routes.push(`${base}/recitation`, `${base}/recitation/history`);
  }

  return [...new Set(routes)];
}
