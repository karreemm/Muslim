"use client";

import { useTranslation } from "@/hooks/general/useTranslation";
import useMediaQuery from "@/hooks/general/useMediaQuery";
import { surahNames } from "@/constants/quranData";
import type { QuranPagesPerView } from "@/hooks/readQuran/useQuranPagesPerView";
import {
  formatNumberRange,
  getPageContext,
  getRubOrdinal,
  getVisibleReaderPages,
  type QuranReaderMode,
} from "@/lib/quranLayout/pageMetadata";

interface QuranPageContextBarProps {
  language: string;
  mode: QuranReaderMode;
  pageNumbers: number[];
  currentPage?: number | null;
  pagesPerView?: QuranPagesPerView;
  surahNumber?: number;
  juzNumber?: number;
}

const SURAH_NAME_BY_NUMBER = new Map(
  surahNames.map((surah) => [surah.number, surah]),
);

function getSurahName(number: number, language: string): string {
  const surah = SURAH_NAME_BY_NUMBER.get(number);
  if (!surah) return String(number);
  return language === "ar" ? surah.ar : surah.en;
}

export default function QuranPageContextBar({
  language,
  mode,
  pageNumbers,
  currentPage,
  pagesPerView,
  surahNumber,
  juzNumber,
}: QuranPageContextBarProps) {
  const { t } = useTranslation();
  const getRubLabel = (hizbQuarter: number): string => {
    switch (getRubOrdinal(hizbQuarter)) {
      case 1:
        return t("readQuran.rubFirst");
      case 2:
        return t("readQuran.rubSecond");
      case 3:
        return t("readQuran.rubThird");
      case 4:
        return t("readQuran.rubFourth");
    }
  };

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const twoPage =
    isDesktop && pagesPerView === 2 && pageNumbers.length > 1;

  const visiblePages = getVisibleReaderPages({
    pageNumbers,
    currentPage,
    twoPage,
  });

  const groups = visiblePages
    .map((page) => ({
      page,
      context: getPageContext(page, { mode, surahNumber, juzNumber }),
    }))
    .filter(
      (
        group,
      ): group is {
        page: number;
        context: NonNullable<ReturnType<typeof getPageContext>>;
      } => group.context !== null,
    );

  if (groups.length === 0) return null;

  return (
    <div
      data-quran-page-context=""
      role="group"
      aria-label={t("readQuran.pageContextLabel")}
      className="mt-3 border-t border-border/50 pt-3"
    >
      <div
        dir={groups.length > 1 ? "rtl" : undefined}
        className={
          groups.length > 1
            ? "grid grid-cols-2 gap-2"
            : "flex justify-center"
        }
      >
        {groups.map(({ page, context }) => {
          const surahNamesText = context.surahs
            .map((number) => getSurahName(number, language))
            .join(" / ");
          const fields: Array<{ key: string; label: string; allowWrap?: boolean }> =
            [];

          if (mode !== "surah") {
            fields.push({
              key: "surah",
              label: t("readQuran.surahWithName", { name: surahNamesText }),
              allowWrap: true,
            });
          }
          if (mode !== "juz") {
            const latestJuz = context.juzs[context.juzs.length - 1];
            fields.push({
              key: "juz",
              label: t("readQuran.juzWithNumber", {
                number: formatNumberRange([latestJuz], language),
              }),
            });
          }
          const latestHizb = context.hizbs[context.hizbs.length - 1];
          fields.push({
            key: "hizb",
            label: t("readQuran.hizbWithNumber", {
              number: formatNumberRange([latestHizb], language),
            }),
          });
          const latestRub = context.rubs[context.rubs.length - 1];
          fields.push({
            key: "rub",
            label: getRubLabel(latestRub),
          });

          return (
            <div
              key={page}
              data-quran-page-context-page={page}
              dir={language === "ar" ? "rtl" : "ltr"}
              className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1"
            >
              {fields.map((field) => (
                <span
                  key={field.key}
                  className={
                    field.allowWrap
                      ? "min-w-0 break-words text-xs font-semibold text-foreground sm:text-sm"
                      : "whitespace-nowrap text-xs font-medium text-muted-foreground sm:text-sm"
                  }
                >
                  {field.label}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
