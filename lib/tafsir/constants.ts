/**
 * Tafsir books and ayah commentary are static upstream data. Cache both the
 * server-side fetch and the CDN response for one year so new tafsir routes can
 * reuse the same policy without repeated upstream requests or function calls.
 */
export const TAFSEER_REVALIDATE_SECONDS = 60 * 60 * 24 * 365;

/** Number of ayahs shown on each reader page (and pre-rendered by ISR). */
export const TAFSEER_AYAHS_PER_PAGE = 10;

export const TAFSEER_CACHE_CONTROL = `public, s-maxage=${TAFSEER_REVALIDATE_SECONDS}, stale-while-revalidate=604800`;
