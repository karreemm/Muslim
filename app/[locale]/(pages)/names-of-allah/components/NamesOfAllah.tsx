"use client";

import { useMemo, useState } from "react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
  IconStars,
} from "@tabler/icons-react";

import namesFile from "@/data/namesOfAllah/names.json";
import { AppIcon } from "@/components/icons/AppIcon";
import IconQuranStand from "@/components/icons/IconQuranStand";
import SearchNavbar from "@/components/search/SearchNavbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { surahNames } from "@/constants/quranData";
import { matchesSearchTokens, toArabicNumber } from "@/utils/helpers";
import AyahPreview from "./AyahPreview";

const NAMES = [...namesFile.names].sort((a, b) => a.number - b.number);
const SURAH_BY_NUMBER = new Map(surahNames.map((surah) => [surah.number, surah]));

function NumberBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
      {children}
    </span>
  );
}

export default function NamesOfAllah() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";

  const [query, setQuery] = useState("");
  const [openCard, setOpenCard] = useState<number | null>(null);
  const [expandedDescription, setExpandedDescription] = useState<Set<number>>(
    () => new Set(),
  );
  const [activeRef, setActiveRef] = useState<{
    card: number;
    surah: number;
    ayah: number;
  } | null>(null);

  const filteredNames = useMemo(() => {
    const term = query.trim();
    if (!term) return NAMES;

    return NAMES.filter((name) =>
      matchesSearchTokens(
        [
          name.nameAr,
          name.transliteration,
          name.nameEn,
          name.descriptionEn,
          name.descriptionAr,
        ].join(" "),
        term,
      ),
    );
  }, [query]);

  const toggleCard = (number: number) => {
    setOpenCard((current) => (current === number ? null : number));
    setActiveRef(null);
  };

  const toggleDescription = (number: number) => {
    setExpandedDescription((current) => {
      const next = new Set(current);
      if (next.has(number)) next.delete(number);
      else next.add(number);
      return next;
    });
  };

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("namesOfAllah.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell className="pb-32">
        <PageHeader
          title={t("namesOfAllah.title")}
          subtitle={t("namesOfAllah.subtitle")}
        />

        <p className="mb-4 text-sm text-muted-foreground">
          {t("namesOfAllah.countLabel", { count: filteredNames.length })}
        </p>

        {filteredNames.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-lg text-muted-foreground">{t("namesOfAllah.noResults")}</p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredNames.map((name) => {
              const refsOpen = openCard === name.number;
              const isDescriptionOpen = expandedDescription.has(name.number);
              const descriptionId = `allah-name-description-${name.number}`;
              const selected = activeRef?.card === name.number ? activeRef : null;
              const refsId = `allah-name-refs-${name.number}`;

              return (
                <li
                  key={name.number}
                  className={`surface-card p-4 ${
                    refsOpen ? "md:col-span-2 lg:col-span-3" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <NumberBadge>
                      {isArabic ? toArabicNumber(name.number) : name.number}
                    </NumberBadge>

                    <div className="min-w-0 flex-1">
                      {isArabic ? (
                        <div className="flex flex-col gap-2">
                          <h2
                            className="text-xl font-bold leading-snug sm:text-2xl"
                            dir="rtl"
                            lang="ar"
                          >
                            {name.nameAr}
                          </h2>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {name.descriptionAr}
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <span className="flex flex-wrap items-baseline gap-2">
                            <span className="text-xl font-bold leading-snug text-foreground">
                              ({name.transliteration})
                            </span>
                            <span
                              className="text-base font-normal text-muted-foreground"
                              dir="rtl"
                              lang="ar"
                            >
                              {name.nameAr}
                            </span>
                          </span>
                          <span className="block font-medium text-primary">
                            {name.nameEn}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDescription(name.number)}
                            aria-expanded={isDescriptionOpen}
                            aria-controls={descriptionId}
                            className="inline-flex w-fit items-center gap-1 rounded-lg text-xs font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {t(
                              isDescriptionOpen
                                ? "namesOfAllah.hideExplanation"
                                : "namesOfAllah.showExplanation",
                            )}
                            <AppIcon
                              icon={IconChevronDown}
                              className={`text-xs transition-transform duration-200 ${
                                isDescriptionOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          <div
                            id={descriptionId}
                            className={`grid transition-all duration-300 ease-out ${
                              isDescriptionOpen
                                ? "grid-rows-[1fr] opacity-100"
                                : "grid-rows-[0fr] opacity-0"
                            }`}
                          >
                            <p className="min-h-0 overflow-hidden text-sm leading-relaxed text-muted-foreground">
                              {name.descriptionEn}
                            </p>
                          </div>
                        </div>
                      )}

                      {name.quranRefs.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleCard(name.number)}
                          aria-expanded={refsOpen}
                          aria-controls={refsId}
                          className="mt-2 inline-flex w-fit items-center gap-1 rounded-lg text-xs font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <AppIcon
                            icon={IconQuranStand as unknown as typeof IconStars}
                            className="text-sm"
                          />
                          {t(
                            refsOpen
                              ? "namesOfAllah.hideReferences"
                              : "namesOfAllah.showReferences",
                          )}
                          <AppIcon
                            icon={IconChevronDown}
                            className={`text-xs transition-transform duration-200 ${
                              refsOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div
                    id={refsId}
                    className={`grid transition-all duration-300 ease-out ${
                      refsOpen
                        ? "mt-3 grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="border-t border-border pt-3">
                        <div className="flex flex-wrap gap-2">
                          {name.quranRefs.map((ref) => {
                            const surah = SURAH_BY_NUMBER.get(ref.surah);
                            const isSelected =
                              selected?.surah === ref.surah &&
                              selected?.ayah === ref.ayah;

                            return (
                              <button
                                key={`${ref.surah}:${ref.ayah}`}
                                type="button"
                                onClick={() =>
                                  setActiveRef({
                                    card: name.number,
                                    surah: ref.surah,
                                    ayah: ref.ayah,
                                  })
                                }
                                aria-pressed={isSelected}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                  isSelected
                                    ? "border-primary/60 bg-primary/15 text-primary"
                                    : "border-border bg-background/60 text-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
                                }`}
                              >
                                <span>{isArabic ? surah?.ar : surah?.en}</span>
                                <span className="text-muted-foreground">/</span>
                                <span>
                                  {isArabic ? toArabicNumber(ref.ayah) : ref.ayah}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {selected ? (
                          <AyahPreview
                            surahNumber={selected.surah}
                            ayahNumber={selected.ayah}
                            nameAr={name.nameAr}
                          />
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {filteredNames.length > 0 ? (
          <p className="mt-8 rounded-xl border border-border/60 bg-card/40 p-4 text-xs leading-relaxed text-muted-foreground">
            {t("namesOfAllah.disclaimer")}
          </p>
        ) : null}
      </PageShell>
    </>
  );
}
