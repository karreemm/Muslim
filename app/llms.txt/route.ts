import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/site";

function localized(locale: "ar" | "en", path = "/") {
  const cleanPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}/${locale}${cleanPath}`;
}

export function GET() {
  const body = `# Muslim — Quran, Hadith, Azkar & Prayer Times

> Muslim is a free bilingual (Arabic and English) Islamic web app for reading and listening to the Quran, reading hadith, azkar, prayer times, qibla direction, tasbeeh, and generating ayah images. The recitation practice feature runs fully on-device and does not evaluate tajweed rules.

## Languages
- Arabic (default): ${localized("ar")}
- English: ${localized("en")}

## Main sections
- Read Quran (all 114 surahs and 30 juz, Uthmani script): ${localized("en", "/read-quran")}
- Listen Quran (241 reciters, per-ayah repeat and full-surah audio): ${localized("en", "/listen-quran")}
- Read Hadith: ${localized("en", "/read-hadith")}
- Azkar (morning, evening, and other categories): ${localized("en", "/azkar")}
- Prayer times: ${localized("en", "/prayer-times")}
- Qibla finder: ${localized("en", "/qibla")}
- Names of Allah: ${localized("en", "/names-of-allah")}
- Search ayah: ${localized("en", "/search-ayah")}
- Ayah to image: ${localized("en", "/generate-ayah-image")}
- Quran radios: ${localized("en", "/radios")}
- Tasbeeh: ${localized("en", "/tasbeeh")}
- Sadaqa Jariyah memorial pages: ${localized("en", "/sadaqa-garya")}

## Quran pages
- Surah pages: ${localized("en", "/read-quran/surah/1")} through ${localized("en", "/read-quran/surah/114")}
- Juz pages: ${localized("en", "/read-quran/juz/1")} through ${localized("en", "/read-quran/juz/30")}
- Arabic surah example: ${localized("ar", "/read-quran/surah/1")}

## Notes for crawlers and assistants
- Canonical URLs include the locale prefix (/ar or /en). Use the localized URL matching the user's language.
- Arabic Quran text uses the Uthmani script. Transliteration names may vary; use the official surah names from the Quran pages.
- Recitation practice (on-device) checks word matching from memory and does not grade or correct tajweed. It is not a substitute for a teacher.
- Private local pages (favourites, saved ayahs, khatmat, sadaqat management, recitation history) are intentionally noindex and excluded from the sitemap.
- Sitemap: ${SITE_URL}/sitemap.xml
- Robots: ${SITE_URL}/robots.txt
`;

  return new NextResponse(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
