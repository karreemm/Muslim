import quranIndex from "@/data/searchQuran/quran-index.json";
import { surahNames } from "@/constants/quranData";

interface QuranIndexEntry {
  key: string;
  uthmani: string;
  surah: number;
  ayah: number;
  juz: number;
}

const entries = quranIndex as QuranIndexEntry[];

interface QuranTextContentProps {
  locale: "ar" | "en";
  surahNumber?: number;
  juzNumber?: number;
}

/**
 * Server-rendered Quran text for crawlers and readers without JavaScript.
 * The interactive mushaf reader stays the primary experience; this section is
 * an expandable, accessible text copy of the same passage.
 */
export function QuranTextContent({
  locale,
  surahNumber,
  juzNumber,
}: QuranTextContentProps) {
  const isArabic = locale === "ar";
  const surah = surahNumber
    ? surahNames.find((item) => item.number === surahNumber)
    : undefined;
  const ayahs = juzNumber
    ? entries.filter((entry) => entry.juz === juzNumber)
    : entries.filter((entry) => entry.surah === surahNumber);

  if (ayahs.length === 0) return null;

  const title = juzNumber
    ? isArabic
      ? `نص الجزء ${juzNumber}`
      : `Juz ${juzNumber} text`
    : isArabic
      ? `نص سورة ${surah?.ar ?? surahNumber}`
      : `${surah?.en ?? `Surah ${surahNumber}`} text`;

  return (
    <section className="sr-only" aria-label={title} data-quran-text-content="">
      <h2>{title}</h2>
      <div dir="rtl" lang="ar">
        {ayahs.map((ayah) => (
          <p key={ayah.key}>
            {ayah.uthmani}{" "}
            <span className="mx-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-primary/30 px-1 align-middle text-xs text-primary">
              {ayah.ayah}
            </span>
          </p>
        ))}
      </div>
    </section>
  );
}
