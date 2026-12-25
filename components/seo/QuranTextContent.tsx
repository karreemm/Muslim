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
    <details className="surface-card mx-auto mb-16 w-[92%] max-w-4xl px-5 py-4 text-start">
      <summary className="cursor-pointer text-sm font-semibold text-foreground">
        {title}
      </summary>
      <div
        dir="rtl"
        lang="ar"
        className="mt-4 space-y-4 font-[family-name:var(--font-amiri-quran)] text-xl leading-loose text-foreground"
      >
        {ayahs.map((ayah) => (
          <p key={ayah.key}>
            {ayah.uthmani}{" "}
            <span className="mx-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-primary/30 px-1 align-middle text-xs text-primary">
              {ayah.ayah}
            </span>
          </p>
        ))}
      </div>
    </details>
  );
}
