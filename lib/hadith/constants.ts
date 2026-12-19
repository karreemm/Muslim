/**
 * Hadith content is effectively static upstream. Keep it cached for one year
 * to avoid daily/monthly ISR regenerations and upstream API calls.
 */
export const HADITH_REVALIDATE_SECONDS = 60 * 60 * 24 * 365;
