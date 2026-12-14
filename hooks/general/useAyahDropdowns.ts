import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useDebounce } from "@/hooks/general/useDebounce";
import { surahNames } from "@/constants/quranData";
import { getSurahVerses } from "@/lib/quranLayout/client";
import {
  matchesSearchTokens,
  normalizeSearchText,
  toEnglishNumber,
} from "@/utils/helpers";
import type { QuranVerse } from "@/hooks/readQuran";
import type { DropdownItem } from "@/types/ayahImage";

interface TextSearchMatch {
  surah: number;
  ayah: number;
  text: string;
}

function wordCount(query: string) {
  return query.trim().split(/\s+/).filter(Boolean).length;
}

function isNumericQuery(query: string) {
  return /^\d+$/.test(toEnglishNumber(query.trim()));
}

/** Surah content search starts at three words. */
export function isSurahContentQuery(query: string) {
  return wordCount(query) >= 3;
}

/** Ayah content search starts at three letters, matching the scoped surah. */
export function isAyahContentQuery(query: string) {
  const trimmed = query.trim();
  if (!trimmed || isNumericQuery(trimmed)) return false;
  return normalizeSearchText(trimmed).replace(/\s+/g, "").length >= 3;
}

/** Wait for a pause so each keystroke does not re-scan the local index. */
const CONTENT_SEARCH_DEBOUNCE_MS = 350;

function verseText(verse: QuranVerse) {
  return verse.words
    .filter((word) => word.char_type_name !== "end")
    .map((word) => word.text_uthmani)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingBasmala(text: string, surah: number, ayah: number) {
  if (surah === 1 || surah === 9 || ayah !== 1) return text;

  const words = text.trim().split(/\s+/);
  if (words.length <= 4) return text;

  const prefix = normalizeSearchText(words.slice(0, 4).join(" "));
  if (prefix !== "بسم الله الرحمن الرحيم") return text;

  return words.slice(4).join(" ");
}

function toMatch(match: {
  numberInSurah: number;
  text: string;
  surah: { number: number };
}): TextSearchMatch {
  return {
    surah: match.surah.number,
    ayah: match.numberInSurah,
    text: stripLeadingBasmala(
      match.text,
      match.surah.number,
      match.numberInSurah,
    ),
  };
}

export function useAyahDropdowns(
  language: string,
  surahNumber: number,
  ayahNumber: number,
) {
  const { t } = useTranslation();
  const [surahQuery, setSurahQuery] = useState("");
  const [ayahQuery, setAyahQuery] = useState("");
  const [showSurahDropdown, setShowSurahDropdown] = useState(false);
  const [showAyahDropdown, setShowAyahDropdown] = useState(false);
  const [ayahTexts, setAyahTexts] = useState<Map<number, string>>(new Map());
  const [surahSearchResults, setSurahSearchResults] = useState<
    TextSearchMatch[]
  >([]);
  const [ayahSearchResults, setAyahSearchResults] = useState<TextSearchMatch[]>(
    [],
  );
  const [surahSearching, setSurahSearching] = useState(false);
  const [ayahSearching, setAyahSearching] = useState(false);

  const selectedSurahMeta = useMemo(
    () => surahNames.find((s) => s.number === surahNumber) ?? surahNames[0],
    [surahNumber],
  );

  // Scan the 4 MB local index only after the user pauses typing.
  const debouncedSurahQuery = useDebounce(
    surahQuery,
    CONTENT_SEARCH_DEBOUNCE_MS,
  );
  const debouncedAyahQuery = useDebounce(ayahQuery, CONTENT_SEARCH_DEBOUNCE_MS);

  const filteredSurahs = useMemo(() => {
    const query = surahQuery.trim();
    if (!query) return surahNames;
    if (isSurahContentQuery(query)) return [];
    return surahNames.filter((surah) =>
      matchesSearchTokens(`${surah.en} ${surah.ar} ${surah.number}`, query),
    );
  }, [surahQuery]);

  const surahDropdownItems = useMemo<DropdownItem[]>(() => {
    if (isSurahContentQuery(surahQuery) && surahSearchResults.length > 0) {
      const seen = new Set<number>();
      const items: DropdownItem[] = [];

      for (const match of surahSearchResults) {
        if (seen.has(match.surah)) continue;
        seen.add(match.surah);
        const meta = surahNames.find((surah) => surah.number === match.surah);
        if (!meta) continue;
        items.push({
          value: match.surah,
          label: language === "ar" ? meta.arTashkeel : meta.en,
          description: `﴿${match.ayah}﴾ ${match.text}`,
          ayahNumber: match.ayah,
        });
      }

      return items;
    }

    return filteredSurahs.map((surah) => ({
      value: surah.number,
      label: language === "ar" ? surah.arTashkeel : surah.en,
      meta: t("generateAyahImage.surahOption", {
        number: surah.number,
        count: surah.ayahs,
      }),
    }));
  }, [filteredSurahs, language, surahQuery, surahSearchResults, t]);

  const ayahNumbers = useMemo<number[]>(() => {
    const count = selectedSurahMeta?.ayahs ?? 0;
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [selectedSurahMeta]);

  const filteredAyahs = useMemo(() => {
    const query = toEnglishNumber(ayahQuery.trim());
    if (!query) return ayahNumbers;
    if (isAyahContentQuery(ayahQuery)) return [];
    return ayahNumbers.filter((ayah) => String(ayah).includes(query));
  }, [ayahNumbers, ayahQuery]);

  const ayahDropdownItems = useMemo<DropdownItem[]>(() => {
    if (isAyahContentQuery(ayahQuery) && ayahSearchResults.length > 0) {
      return ayahSearchResults.map((match) => ({
        value: match.ayah,
        label: t("generateAyahImage.ayahOption", { number: match.ayah }),
        description: match.text,
        ayahNumber: match.ayah,
      }));
    }

    return filteredAyahs.map((ayah) => ({
      value: ayah,
      label: t("generateAyahImage.ayahOption", { number: ayah }),
      description: ayahTexts.get(ayah),
      ayahNumber: ayah,
    }));
  }, [ayahQuery, ayahSearchResults, ayahTexts, filteredAyahs, t]);

  const surahNeedsMoreWords =
    wordCount(surahQuery) === 2 && filteredSurahs.length === 0;

  const ayahNeedsMoreLetters =
    ayahQuery.trim() !== "" &&
    !isNumericQuery(ayahQuery) &&
    normalizeSearchText(ayahQuery).replace(/\s+/g, "").length < 3 &&
    filteredAyahs.length === 0;

  const surahEmptyLabel = surahSearching
    ? t("common.searching")
    : surahNeedsMoreWords
      ? t("generateAyahImage.surahContentHint", { count: 3 })
      : t("generateAyahImage.noSurahFound");

  const ayahEmptyLabel = ayahSearching
    ? t("common.searching")
    : ayahNeedsMoreLetters
      ? t("generateAyahImage.ayahContentHint", { count: 3 })
      : t("generateAyahImage.noAyahFound");

  useEffect(() => {
    if (!showAyahDropdown) return;

    let alive = true;
    getSurahVerses(surahNumber)
      .then((verses) => {
        if (!alive) return;
        const texts = new Map<number, string>();
        for (const verse of verses) {
          const ayah = Number(verse.verse_key.split(":")[1]);
          texts.set(ayah, verseText(verse));
        }
        setAyahTexts(texts);
      })
      .catch(() => {
        if (alive) setAyahTexts(new Map());
      });

    return () => {
      alive = false;
    };
  }, [showAyahDropdown, surahNumber]);

  useEffect(() => {
    const query = debouncedSurahQuery.trim();
    if (!isSurahContentQuery(query)) {
      setSurahSearchResults([]);
      setSurahSearching(false);
      return;
    }

    let alive = true;
    setSurahSearching(true);

    void (async () => {
      try {
        const { searchLocalQuran } = await import("@/utils/searchQuran");
        const result = searchLocalQuran(query, "all", 1, 30, false);
        if (alive) setSurahSearchResults(result.matches.map(toMatch));
      } catch {
        if (alive) setSurahSearchResults([]);
      } finally {
        if (alive) setSurahSearching(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [debouncedSurahQuery]);

  useEffect(() => {
    const query = debouncedAyahQuery.trim();
    if (!isAyahContentQuery(query)) {
      setAyahSearchResults([]);
      setAyahSearching(false);
      return;
    }

    let alive = true;
    setAyahSearching(true);

    void (async () => {
      try {
        const { searchLocalQuran } = await import("@/utils/searchQuran");
        const result = searchLocalQuran(query, surahNumber, 1, 30, false);
        if (alive) setAyahSearchResults(result.matches.map(toMatch));
      } catch {
        if (alive) setAyahSearchResults([]);
      } finally {
        if (alive) setAyahSearching(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [debouncedAyahQuery, surahNumber]);

  const selectedSurahLabel =
    language === "ar" ? selectedSurahMeta.ar : selectedSurahMeta.en;

  const selectedAyahLabel = t("generateAyahImage.ayahOption", {
    number: ayahNumber,
  });

  const clearSurahQuery = useCallback(() => setSurahQuery(""), []);
  const clearAyahQuery = useCallback(() => setAyahQuery(""), []);

  return {
    surahQuery,
    ayahQuery,
    showSurahDropdown,
    showAyahDropdown,
    selectedSurahMeta,
    surahDropdownItems,
    ayahDropdownItems,
    selectedSurahLabel,
    selectedAyahLabel,
    surahEmptyLabel,
    ayahEmptyLabel,
    surahNeedsMoreWords,
    ayahNeedsMoreLetters,
    surahSearching,
    ayahSearching,
    setSurahQuery,
    setAyahQuery,
    setShowSurahDropdown,
    setShowAyahDropdown,
    clearSurahQuery,
    clearAyahQuery,
  };
}
