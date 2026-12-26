"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/i18n/LocalizedLink";
import Pagination from "@/components/general/Pagination";
import SearchNavbar from "@/components/search/SearchNavbar";
import { AppIcon } from "@/components/icons/AppIcon";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { useSavedTafsir } from "@/context/features/SavedTafsirContext";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { surahNames } from "@/constants/quranData";
import { TAFSEER_AYAHS_PER_PAGE } from "@/lib/tafsir/constants";
import { localizePath } from "@/lib/i18n";
import { ayahCountUnit } from "@/lib/recitation/format";
import { SITE_URL } from "@/lib/site";
import { getSurahVerses } from "@/lib/quranLayout/client";
import type { QuranVerse } from "@/lib/quranLayout/types";
import {
  getAyahTafseer,
  type AyahTafseer,
} from "@/lib/services/readQuran/GetTafseer";
import {
  getTafsirBookBySlug,
  tafsirBookName,
} from "@/lib/tafsir/books";
import {
  normalizeSearchText,
  removeDiacritics,
  toArabicNumber,
  toEnglishNumber,
} from "@/utils/helpers";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import TafsirAyahCard, { type TafsirAyahState } from "./TafsirAyahCard";

const tafsirCache = new Map<string, AyahTafseer>();
const tafsirRequests = new Map<string, Promise<AyahTafseer | null>>();

function cacheKey(bookId: number, surahNumber: number, ayahNumber: number) {
  return `${bookId}:${surahNumber}:${ayahNumber}`;
}

async function loadAyahTafsir(
  bookId: number,
  surahNumber: number,
  ayahNumber: number,
): Promise<AyahTafseer | null> {
  const key = cacheKey(bookId, surahNumber, ayahNumber);
  const cached = tafsirCache.get(key);
  if (cached) return cached;

  const pending = tafsirRequests.get(key);
  if (pending) return pending;

  const request = getAyahTafseer(bookId, surahNumber, ayahNumber)
    .then((data) => {
      if (data) tafsirCache.set(key, data);
      tafsirRequests.delete(key);
      return data;
    })
    .catch(() => {
      tafsirRequests.delete(key);
      return null;
    });

  tafsirRequests.set(key, request);
  return request;
}

interface TafsirSurahReaderProps {
  bookSlug: string;
  bookId: number;
  bookLanguage: "ar" | "en";
  surahNumber: number;
  /** First server-rendered page; avoids refetching it on the client. */
  initialVerses?: QuranVerse[];
  initialTafsir?: Record<number, AyahTafseer>;
}

export default function TafsirSurahReader({
  bookSlug,
  bookId,
  bookLanguage,
  surahNumber,
  initialVerses,
  initialTafsir,
}: TafsirSurahReaderProps) {
  const { language } = useLanguage() as { language: "ar" | "en" };
  const { t } = useTranslation();
  const { isTafsirSaved, saveTafsir, removeTafsir } = useSavedTafsir();
  const isArabic = language === "ar";

  const book = getTafsirBookBySlug(bookSlug);
  const bookName = book ? tafsirBookName(book, language) : bookSlug;
  const surahMeta = surahNames[surahNumber - 1];
  const surahName = surahMeta
    ? isArabic
      ? surahMeta.ar
      : surahMeta.en
    : String(surahNumber);
  const ayahCount = surahMeta?.ayahs ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(ayahCount / TAFSEER_AYAHS_PER_PAGE),
  );
  const seedVerses = useMemo(() => initialVerses ?? [], [initialVerses]);
  const seedTafsir = useMemo(() => initialTafsir ?? {}, [initialTafsir]);

  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [verses, setVerses] = useState<QuranVerse[] | null>(
    seedVerses.length > 0 ? seedVerses : null,
  );
  const [allVersesLoaded, setAllVersesLoaded] = useState(
    seedVerses.length >= ayahCount,
  );
  const [versesError, setVersesError] = useState(false);
  const [tafsirState, setTafsirState] = useState<
    Record<number, TafsirAyahState>
  >(() => {
    const initial: Record<number, TafsirAyahState> = {};
    for (const [rawAyah, data] of Object.entries(seedTafsir)) {
      const ayahNumber = Number(rawAyah);
      if (!Number.isInteger(ayahNumber)) continue;
      tafsirCache.set(cacheKey(bookId, surahNumber, ayahNumber), data);
      initial[ayahNumber] = { status: "ready", data };
    }
    return initial;
  });
  const [expandedAyah, setExpandedAyah] = useState<number | null>(() => {
    const firstKey = seedVerses[0]?.verse_key;
    const parsed = firstKey
      ? Number.parseInt(firstKey.split(":")[1] ?? "", 10)
      : NaN;
    return Number.isInteger(parsed) ? parsed : null;
  });

  const retryVerses = useCallback(() => {
    setVersesError(false);
    getSurahVerses(surahNumber)
      .then((loaded) => {
        setVerses(loaded);
        setAllVersesLoaded(true);
      })
      .catch(() => setVersesError(true));
  }, [surahNumber]);

  useEffect(() => {
    const applyHash = () => {
      const match = window.location.hash.match(/^#ayah-(\d+)$/);
      if (!match) return;
      const target = Number.parseInt(match[1], 10);
      if (
        Number.isInteger(target) &&
        target >= 1 &&
        target <= ayahCount
      ) {
        setPage(Math.min(totalPages, Math.ceil(target / TAFSEER_AYAHS_PER_PAGE)));
      }
    };

    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [ayahCount, totalPages]);

  const pageAyahs = useMemo(() => {
    const start = (page - 1) * TAFSEER_AYAHS_PER_PAGE + 1;
    const end = Math.min(page * TAFSEER_AYAHS_PER_PAGE, ayahCount);
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  }, [ayahCount, page]);

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = normalizeSearchText(trimmedQuery);
  const numericQuery = toEnglishNumber(trimmedQuery);
  const isNumericQuery = /^\d+$/.test(numericQuery);
  const isQueryTooShort =
    trimmedQuery.length > 0 &&
    !isNumericQuery &&
    removeDiacritics(trimmedQuery).length < 3;
  const searchActive = trimmedQuery.length > 0 && !isQueryTooShort;

  // Only page 1 is server-rendered. Load the full surah verses on demand when
  // the reader opens a later page or searches across the surah.
  useEffect(() => {
    if (allVersesLoaded) return;
    const needsFullVerses =
      seedVerses.length === 0 || page > 1 || searchActive;
    if (!needsFullVerses) return;

    let active = true;
    setVersesError(false);
    getSurahVerses(surahNumber)
      .then((loaded) => {
        if (!active) return;
        setVerses(loaded);
        setAllVersesLoaded(true);
      })
      .catch(() => {
        if (active) setVersesError(true);
      });
    return () => {
      active = false;
    };
  }, [
    allVersesLoaded,
    page,
    searchActive,
    seedVerses.length,
    surahNumber,
  ]);

  const matchingAyahNumbers = useMemo(() => {
    if (!searchActive || !allVersesLoaded) return null;

    if (isNumericQuery) {
      const target = Number.parseInt(numericQuery, 10);
      return target >= 1 && target <= ayahCount ? [target] : [];
    }

    if (!normalizedQuery) return [];
    const matches: number[] = [];

    for (const verse of verses ?? []) {
      const ayah = Number.parseInt(verse.verse_key.split(":")[1] ?? "", 10);
      if (!Number.isInteger(ayah)) continue;
      const text = verse.words
        .filter((word) => word.char_type_name !== "end")
        .map((word) => word.text_uthmani)
        .join(" ");
      if (normalizeSearchText(text).includes(normalizedQuery)) {
        matches.push(ayah);
      }
    }

    return matches.sort((a, b) => a - b);
  }, [allVersesLoaded, ayahCount, isNumericQuery, normalizedQuery, numericQuery, searchActive, verses]);

  const searchPages = searchActive
    ? Math.max(1, Math.ceil((matchingAyahNumbers?.length ?? 0) / TAFSEER_AYAHS_PER_PAGE))
    : totalPages;

  const visibleAyahs = useMemo(() => {
    if (searchActive) {
      const matches = matchingAyahNumbers ?? [];
      return matches.slice(
        (page - 1) * TAFSEER_AYAHS_PER_PAGE,
        page * TAFSEER_AYAHS_PER_PAGE,
      );
    }
    return pageAyahs;
  }, [matchingAyahNumbers, page, pageAyahs, searchActive]);

  useEffect(() => {
    setPage(1);
  }, [trimmedQuery]);

  useEffect(() => {
    setExpandedAyah(visibleAyahs[0] ?? null);
  }, [visibleAyahs]);

  useEffect(() => {
    if (visibleAyahs.length === 0) return;
    let active = true;

    setTafsirState((prev) => {
      const next = { ...prev };
      for (const ayahNumber of visibleAyahs) {
        const key = cacheKey(bookId, surahNumber, ayahNumber);
        const cached = tafsirCache.get(key);
        if (cached) {
          next[ayahNumber] = { status: "ready", data: cached };
        } else if (!next[ayahNumber] || next[ayahNumber].status === "error") {
          next[ayahNumber] = { status: "loading" };
        }
      }
      return next;
    });

    for (const ayahNumber of visibleAyahs) {
      const key = cacheKey(bookId, surahNumber, ayahNumber);
      if (tafsirCache.has(key)) continue;

      const request = loadAyahTafsir(bookId, surahNumber, ayahNumber);
      request.then((data) => {
        if (!active) return;
        setTafsirState((prev) => ({
          ...prev,
          [ayahNumber]: data
            ? { status: "ready", data }
            : { status: "error" },
        }));
      });
    }

    return () => {
      active = false;
    };
  }, [bookId, surahNumber, visibleAyahs]);

  useEffect(() => {
    if (!verses) return;
    const match = window.location.hash.match(/^#ayah-(\d+)$/);
    if (!match) return;
    const target = Number.parseInt(match[1], 10);
    if (!visibleAyahs.includes(target)) return;

    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`ayah-${target}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [visibleAyahs, verses]);

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const retryTafsir = (ayahNumber: number) => {
    const key = cacheKey(bookId, surahNumber, ayahNumber);
    tafsirCache.delete(key);
    tafsirRequests.delete(key);
    setTafsirState((prev) => ({ ...prev, [ayahNumber]: { status: "loading" } }));
    loadAyahTafsir(bookId, surahNumber, ayahNumber).then((data) => {
      setTafsirState((prev) => ({
        ...prev,
        [ayahNumber]: data ? { status: "ready", data } : { status: "error" },
      }));
    });
  };

  const toggleTafsir = (ayahNumber: number) => {
    setExpandedAyah((current) => (current === ayahNumber ? null : ayahNumber));
  };

  const toggleSave = useCallback(
    (ayahNumber: number) => {
      if (isTafsirSaved(bookSlug, surahNumber, ayahNumber)) {
        removeTafsir({ bookSlug, surahNumber, ayahNumber });
        return;
      }

      const state = tafsirState[ayahNumber];
      const preview =
        state?.status === "ready" && state.data?.text
          ? state.data.text.trim().slice(0, 180)
          : undefined;
      const text =
        state?.status === "ready" && state.data?.text
          ? state.data.text
          : undefined;

      saveTafsir({
        bookSlug,
        bookId,
        surahNumber,
        ayahNumber,
        savedAt: Date.now(),
        preview,
        text,
      });
    },
    [
      bookId,
      bookSlug,
      isTafsirSaved,
      removeTafsir,
      saveTafsir,
      surahNumber,
      tafsirState,
    ],
  );

  const verseByAyah = useMemo(() => {
    const map = new Map<number, QuranVerse>();
    for (const verse of verses ?? []) {
      const parts = verse.verse_key.split(":");
      const ayah = Number.parseInt(parts[1] ?? "", 10);
      if (Number.isInteger(ayah)) map.set(ayah, verse);
    }
    return map;
  }, [verses]);

  const prevSurah = surahNumber > 1 ? surahNumber - 1 : null;
  const nextSurah = surahNumber < 114 ? surahNumber + 1 : null;
  const searchResultCount = matchingAyahNumbers?.length ?? 0;
  const searchResultsLabel =
    searchResultCount === 1
      ? t("tafsir.reader.searchResultsOne", {
          count: isArabic ? toArabicNumber(1) : 1,
        })
      : searchResultCount === 2
        ? t("tafsir.reader.searchResultsTwo", {
            count: isArabic ? toArabicNumber(2) : 2,
          })
        : t("tafsir.reader.searchResults", {
            count: isArabic
              ? toArabicNumber(searchResultCount)
              : searchResultCount,
            unit: ayahCountUnit(searchResultCount, language),
          });

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: t("tafsir.reader.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell
        width="content"
        decorations={
          <div className="absolute left-1/2 top-0 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <PageHeader
          title={t("readQuran.surahWithName", { name: surahName })}
          subtitle={bookName}
        />

        {isQueryTooShort ? (
          <p className="mb-4 text-center text-sm text-destructive">
            {t("common.searchShort", { min: 3 })}
          </p>
        ) : null}
        {searchActive && searchResultCount > 0 ? (
          <p className="mb-4 text-center text-sm text-muted-foreground">
            {searchResultsLabel}
          </p>
        ) : null}

        <div className="mb-6 flex items-center justify-between gap-3">
        {prevSurah ? (
          <Link
            href={`/read-tafsir/book/${bookSlug}/surah/${prevSurah}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:text-primary"
          >
            <AppIcon
              icon={isArabic ? IconArrowRight : IconArrowLeft}
              className="text-sm"
            />
            {t("tafsir.reader.previousSurah")}
          </Link>
        ) : (
          <span />
        )}
        {nextSurah ? (
          <Link
            href={`/read-tafsir/book/${bookSlug}/surah/${nextSurah}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:text-primary"
          >
            {t("tafsir.reader.nextSurah")}
            <AppIcon
              icon={isArabic ? IconArrowLeft : IconArrowRight}
              className="text-sm"
            />
          </Link>
        ) : (
          <span />
        )}
      </div>

      {versesError ? (
        <div className="surface-card mx-auto max-w-xl p-6 text-center">
          <p className="text-sm text-destructive">{t("tafsir.reader.loadError")}</p>
          <button
            type="button"
            onClick={retryVerses}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            {t("tafsir.reader.retry")}
          </button>
        </div>
      ) : !verses ? (
        <div className="space-y-6">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="surface-card h-72 animate-pulse bg-muted/30" />
          ))}
        </div>
      ) : visibleAyahs.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <p className="text-lg">{t("common.noResults")}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleAyahs.map((ayahNumber) => {
            const shareUrl = `${SITE_URL}${localizePath(
              language,
              `/read-tafsir/book/${bookSlug}/surah/${surahNumber}#ayah-${ayahNumber}`,
            )}`;

            return (
              <TafsirAyahCard
                key={ayahNumber}
                bookLanguage={bookLanguage}
                ayahNumber={ayahNumber}
                verse={verseByAyah.get(ayahNumber) ?? null}
                tafsirState={tafsirState[ayahNumber]}
                expanded={expandedAyah === ayahNumber}
                onToggle={() => toggleTafsir(ayahNumber)}
                isSaved={isTafsirSaved(bookSlug, surahNumber, ayahNumber)}
                onToggleSave={() => toggleSave(ayahNumber)}
                onRetry={() => retryTafsir(ayahNumber)}
                shareUrl={shareUrl}
                language={language}
              />
            );
          })}

          {searchPages > 1 ? (
            <Pagination
              currentPage={page}
              totalPages={searchPages}
              onPageChange={handlePageChange}
            />
          ) : null}
        </div>
      )}
      </PageShell>
    </>
  );
}
