import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/site";

function localized(locale: "ar" | "en", path = "/") {
  const cleanPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}/${locale}${cleanPath}`;
}

export function GET() {
  const body = `# Muslim — Quran, Hadith, Azkar & Prayer Times

> Muslim is a free bilingual (Arabic and English) Islamic web app for reading and listening to the Quran, reading hadith, azkar, prayer times, qibla direction, tasbeeh, on-device recitation practice, and generating ayah images. The recitation practice feature checks memorized words and, when enabled, adds pronunciation and tajweed practice hints. Hints are guidance only, not a teacher’s ruling or certification.

## Languages
- Arabic (default): ${localized("ar")}
- English: ${localized("en")}

## Main sections (English)
- Read Quran (all 114 surahs and 30 juz, Uthmani script): ${localized("en", "/read-quran")}
- Listen Quran (reciters, per-ayah repeat and full-surah audio): ${localized("en", "/listen-quran")}
- Read Hadith (7 books, chapter navigation and search): ${localized("en", "/read-hadith")}
- Azkar (morning, evening, and other categories): ${localized("en", "/azkar")}
- Prayer times: ${localized("en", "/prayer-times")}
- Qibla finder: ${localized("en", "/qibla")}
- Names of Allah: ${localized("en", "/names-of-allah")}
- Search ayah: ${localized("en", "/search-ayah")}
- Ayah to image: ${localized("en", "/generate-ayah-image")}
- Quran radios: ${localized("en", "/radios")}
- Tasbeeh: ${localized("en", "/tasbeeh")}
- On-device recitation practice (word matching from memory, with optional pronunciation and tajweed practice hints): ${localized("en", "/recitation")}
- Sadaqa Jariyah memorial pages: ${localized("en", "/sadaqa-garya")}

## Quran pages
- Surah pages: ${localized("en", "/read-quran/surah/1")} through ${localized("en", "/read-quran/surah/114")}
- Juz pages: ${localized("en", "/read-quran/juz/1")} through ${localized("en", "/read-quran/juz/30")}
- Arabic surah example: ${localized("ar", "/read-quran/surah/1")}

## Detailed content links
- Hadith books:
  - Sahih Bukhari: ${localized("en", "/read-hadith/book/sahih-bukhari")}
  - Sahih Muslim: ${localized("en", "/read-hadith/book/sahih-muslim")}
  - Jami' Al-Tirmidhi: ${localized("en", "/read-hadith/book/al-tirmidhi")}
  - Sunan Abu Dawood: ${localized("en", "/read-hadith/book/abu-dawood")}
  - Sunan Ibn-e-Majah: ${localized("en", "/read-hadith/book/ibn-e-majah")}
  - Sunan An-Nasa'i: ${localized("en", "/read-hadith/book/sunan-nasai")}
  - Mishkat Al-Masabih: ${localized("en", "/read-hadith/book/mishkat")}
- Listen reciter pages: ${localized("en", "/listen-quran/reciter/mp3quran.123.123")} (pattern: /listen-quran/reciter/{editionId})
- Listen surah pages: ${localized("en", "/listen-quran/reciter/mp3quran.123.123/1")} (pattern: /listen-quran/reciter/{editionId}/{surahNumber})
- Recitation practice: ${localized("en", "/recitation")} and ${localized("ar", "/recitation")}

## بالعربية

> مسلم منصة إسلامية مجانية ثنائية اللغة (العربية والإنجليزية) لقراءة القرآن الكريم والاستماع إليه، وتصفح الحديث الشريف، والأذكار، ومواقيت الصلاة، واتجاه القبلة، والسبحة، والتسميع على الجهاز، وتحويل الآيات إلى صور. ميزة التسميع تتحقّق من الكلمات المحفوظة، وعند التفعيل تضيف ملاحظات عن النطق والتجويد. هذه الملاحظات إرشادية فقط وليست حكمًا من معلّم أو شهادة إتمام.

### الأقسام الرئيسية
- قراءة القرآن (114 سورة و30 جزءًا بالرسم العثماني): ${localized("ar", "/read-quran")}
- الاستماع إلى القرآن (تلاوات كاملة وتكرار الآية): ${localized("ar", "/listen-quran")}
- قراءة الحديث (7 كتب مع الأبواب والبحث): ${localized("ar", "/read-hadith")}
- الأذكار (الصباح والمساء وأذكار أخرى): ${localized("ar", "/azkar")}
- مواقيت الصلاة: ${localized("ar", "/prayer-times")}
- اتجاه القبلة: ${localized("ar", "/qibla")}
- أسماء الله الحسنى: ${localized("ar", "/names-of-allah")}
- البحث في القرآن: ${localized("ar", "/search-ayah")}
- تحويل الآية إلى صورة: ${localized("ar", "/generate-ayah-image")}
- إذاعات القرآن: ${localized("ar", "/radios")}
- السبحة: ${localized("ar", "/tasbeeh")}
- التسميع من الحفظ على الجهاز (مطابقة الكلمات من الحفظ مع ملاحظات اختيارية عن النطق والتجويد): ${localized("ar", "/recitation")}
- صفحات الصدقة الجارية: ${localized("ar", "/sadaqa-garya")}

### صفحات القرآن
- السور: ${localized("ar", "/read-quran/surah/1")} إلى ${localized("ar", "/read-quran/surah/114")}
- الأجزاء: ${localized("ar", "/read-quran/juz/1")} إلى ${localized("ar", "/read-quran/juz/30")}
- مثال سورة الفاتحة: ${localized("ar", "/read-quran/surah/1")}

### روابط محتوى تفصيلية
- كتب الحديث:
  - صحيح البخاري: ${localized("ar", "/read-hadith/book/sahih-bukhari")}
  - صحيح مسلم: ${localized("ar", "/read-hadith/book/sahih-muslim")}
  - جامع الترمذي: ${localized("ar", "/read-hadith/book/al-tirmidhi")}
  - سنن أبي داود: ${localized("ar", "/read-hadith/book/abu-dawood")}
  - سنن ابن ماجه: ${localized("ar", "/read-hadith/book/ibn-e-majah")}
  - سنن النسائي: ${localized("ar", "/read-hadith/book/sunan-nasai")}
  - مشكاة المصابيح: ${localized("ar", "/read-hadith/book/mishkat")}
- صفحات القراء: ${localized("ar", "/listen-quran/reciter/mp3quran.123.123")} (النمط: /listen-quran/reciter/{editionId})
- صفحات السور للاستماع: ${localized("ar", "/listen-quran/reciter/mp3quran.123.123/1")} (النمط: /listen-quran/reciter/{editionId}/{surahNumber})
- التسميع: ${localized("ar", "/recitation")} و${localized("en", "/recitation")}

## Notes for crawlers and assistants
- Canonical URLs include the locale prefix (/ar or /en). Use the localized URL matching the user's language.
- Arabic Quran text uses the Uthmani script. Transliteration names may vary; use the official surah names from the Quran pages.
- Recitation practice (on-device) checks word matching from memory and, when enabled, adds pronunciation and tajweed practice hints. Hints are guidance only, not a teacher’s ruling or certification, and the model can miss or misflag errors.
- Recitation history is stored locally in the browser and is intentionally noindex and excluded from the sitemap and robots.
- Private local pages (favourites, saved ayahs, khatmat, sadaqat management, recitation history) are intentionally noindex and excluded from the sitemap.
- Sitemap index: ${SITE_URL}/sitemap.xml
- Robots: ${SITE_URL}/robots.txt
`;

  return new NextResponse(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
