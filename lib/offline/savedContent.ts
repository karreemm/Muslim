export interface SavedHadithTextSnapshot {
  textAr: string;
  textEn?: string;
  narratorEn?: string;
  status?: string;
}

type FetchLike = typeof fetch;

/**
 * Fetch the full text of one saved hadith from the app's own Hadith route.
 * Returned strings are kept verbatim so the saved offline copy matches the
 * source text exactly.
 */
export async function fetchSavedHadithText(
  bookId: string,
  numberEn: number,
  fetcher: FetchLike = fetch,
): Promise<SavedHadithTextSnapshot | null> {
  if (!bookId || !Number.isInteger(numberEn) || numberEn < 1) return null;
  try {
    const params = new URLSearchParams({
      mode: "hadiths",
      hadithNumber: String(numberEn),
      book: bookId,
      paginate: "1",
    });
    const response = await fetcher(`/api/hadith?${params.toString()}`);
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const rows = (data as {
      hadiths?: { data?: unknown };
    })?.hadiths?.data;
    if (!Array.isArray(rows)) return null;
    const match = rows.find((row): row is Record<string, unknown> => {
      if (!row || typeof row !== "object") return false;
      const item = row as Record<string, unknown>;
      return (
        Number(item.hadithNumber) === numberEn &&
        (item.bookSlug === undefined || item.bookSlug === bookId)
      );
    });
    if (!match) return null;
    const textAr =
      typeof match.hadithArabic === "string" ? match.hadithArabic : "";
    if (!textAr) return null;
    return {
      textAr,
      ...(typeof match.hadithEnglish === "string" && match.hadithEnglish
        ? { textEn: match.hadithEnglish }
        : {}),
      ...(typeof match.englishNarrator === "string" &&
      match.englishNarrator
        ? { narratorEn: match.englishNarrator }
        : {}),
      ...(typeof match.status === "string" && match.status
        ? { status: match.status }
        : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Fetch the full tafsir text for one saved ayah. The upstream text is stored
 * verbatim without trimming or rewriting.
 */
export async function fetchSavedTafsirText(
  bookId: number,
  surahNumber: number,
  ayahNumber: number,
  fetcher: FetchLike = fetch,
): Promise<string | null> {
  if (
    !Number.isInteger(bookId) ||
    !Number.isInteger(surahNumber) ||
    !Number.isInteger(ayahNumber)
  ) {
    return null;
  }
  try {
    const params = new URLSearchParams({
      tafseerId: String(bookId),
      surahNumber: String(surahNumber),
      ayahNumber: String(ayahNumber),
    });
    const response = await fetcher(`/api/tafseer?${params.toString()}`);
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const text = (data as { text?: unknown })?.text;
    return typeof text === "string" && text.trim() ? text : null;
  } catch {
    return null;
  }
}
