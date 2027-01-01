import { createCachedQuery } from "@/lib/cache/cachedQuery";
import type { AyahTafseer, TafseerBook } from "@/lib/services/readQuran/GetTafseer";
import { TAFSEER_REVALIDATE_SECONDS } from "./constants";

const TAFSEER_BASE_URL = "http://api.quran-tafseer.com/tafseer";
const TAFSEER_TIMEOUT_MS = 15_000;
const TAFSEER_RETRY_DELAY_MS = 200;
const TAFSEER_DEFAULT_RETRY_AFTER_SECONDS = 30;
const TAFSEER_CACHE_TAG = "tafseer";

export class TafseerUpstreamError extends Error {
  readonly status: number;
  readonly retryAfterSec: number;

  constructor(
    message: string,
    status: number,
    retryAfterSec = TAFSEER_DEFAULT_RETRY_AFTER_SECONDS,
  ) {
    super(message);
    this.name = "TafseerUpstreamError";
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

function isValidTafsirAyah(data: unknown): data is AyahTafseer {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const ayah = data as Record<string, unknown>;
  return (
    typeof ayah.text === "string" &&
    (ayah.tafseer_id === undefined || typeof ayah.tafseer_id === "number") &&
    (ayah.tafseer_name === undefined || typeof ayah.tafseer_name === "string") &&
    (ayah.ayah_number === undefined || typeof ayah.ayah_number === "number")
  );
}

/**
 * Keep only the fields the app uses. In particular, drop the upstream
 * `ayah_url` (`/quran/<surah>/<ayah>/`), which is relative to quran-tafseer.com
 * and would otherwise become a false on-site link in the rendered payload.
 */
function normalizeTafsirAyah(ayah: AyahTafseer): AyahTafseer {
  return {
    ...(ayah.tafseer_id !== undefined ? { tafseer_id: ayah.tafseer_id } : {}),
    ...(ayah.tafseer_name !== undefined
      ? { tafseer_name: ayah.tafseer_name }
      : {}),
    ...(ayah.ayah_number !== undefined ? { ayah_number: ayah.ayah_number } : {}),
    text: ayah.text,
  };
}

function isValidTafsirList(data: unknown): data is TafseerBook[] {
  if (!Array.isArray(data) || data.length === 0) return false;
  return data.every((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const book = item as Partial<TafseerBook>;
    return (
      typeof book.id === "number" &&
      Number.isFinite(book.id) &&
      typeof book.name === "string" &&
      book.name.trim().length > 0 &&
      typeof book.language === "string" &&
      book.language.trim().length > 0 &&
      typeof book.book_name === "string" &&
      book.book_name.trim().length > 0
    );
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchValidatedJson<T>(
  url: string,
  validate: (data: unknown) => data is T,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const isLastAttempt = attempt === 1;

    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(TAFSEER_TIMEOUT_MS),
      });

      if (!response.ok) {
        const error = new TafseerUpstreamError(
          `Tafsir source returned HTTP ${response.status}`,
          response.status,
        );
        if (response.status >= 500 && !isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      } else {
        const data: unknown = await response.json().catch(() => null);
        if (validate(data)) return data;

        const error = new TafseerUpstreamError(
          "Tafsir source returned an invalid payload",
          502,
        );
        if (!isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      }
    } catch (error) {
      if (error instanceof TafseerUpstreamError) {
        if (error.status >= 500 && !isLastAttempt) {
          lastError = error;
        } else {
          throw error;
        }
      } else if (!isLastAttempt) {
        lastError =
          error instanceof Error ? error : new Error("Failed to reach tafsir source");
      } else {
        throw error;
      }
    }

    if (!isLastAttempt) await delay(TAFSEER_RETRY_DELAY_MS);
  }

  throw lastError ?? new TafseerUpstreamError("Failed to fetch tafsir data", 503);
}

const loadTafsirAyah = createCachedQuery(
  async (bookId: number, surahNumber: number, ayahNumber: number) => {
    const url = `${TAFSEER_BASE_URL}/${bookId}/${surahNumber}/${ayahNumber}`;
    const data = await fetchValidatedJson(url, isValidTafsirAyah);
    return normalizeTafsirAyah(data);
  },
  {
    keyParts: ["tafsir-ayah"],
    revalidate: TAFSEER_REVALIDATE_SECONDS,
    tags: [TAFSEER_CACHE_TAG],
  },
);

const loadTafsirList = createCachedQuery(
  async () => fetchValidatedJson(TAFSEER_BASE_URL, isValidTafsirList),
  {
    keyParts: ["tafsir-list"],
    revalidate: TAFSEER_REVALIDATE_SECONDS,
    tags: [TAFSEER_CACHE_TAG],
  },
);

/** Cached, validated tafsir ayah; throws instead of caching empty/error data. */
export function getTafsirAyah(
  bookId: number,
  surahNumber: number,
  ayahNumber: number,
): Promise<AyahTafseer> {
  return loadTafsirAyah(bookId, surahNumber, ayahNumber);
}

/** Cached, validated tafsir book list; throws instead of caching an empty list. */
export function getTafsirList(): Promise<TafseerBook[]> {
  return loadTafsirList();
}
