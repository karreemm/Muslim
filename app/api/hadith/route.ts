import { NextResponse } from "next/server";
import { hadithBooks } from "@/constants/hadithData";
import { getIndexedHadithChapter } from "@/lib/hadith/chapterIndex";
import { fetchUpstreamHadith, HadithUpstreamError } from "@/lib/hadith/serverApi";
import { HADITH_REVALIDATE_SECONDS } from "@/lib/hadith/constants";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

const BOOK_SLUGS = new Set(hadithBooks.map((book) => book.slug));
const HADITH_STATUSES = new Set(["Sahih", "Hasan", "Da`eef"]);
const CHAPTER_KEYS = new Set(["mode", "bookSlug", "paginate", "page"]);
const HADITH_KEYS = new Set([
  "mode",
  "hadithEnglish",
  "hadithUrdu",
  "hadithArabic",
  "hadithNumber",
  "book",
  "chapter",
  "status",
  "paginate",
  "page",
]);
const MAX_TEXT_LENGTH = 200;
const MAX_PAGINATE_CHAPTERS = 500;
const MAX_PAGINATE_HADITHS = 100;
const MAX_PAGE = 1000;

function badRequest(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function parseBoundedInt(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "").trim();

    if (!mode) {
      return badRequest("mode is required");
    }

    for (const key of searchParams.keys()) {
      if (searchParams.getAll(key).length !== 1) {
        return badRequest("Duplicate query parameter");
      }
    }

    const params: Record<string, string | undefined> = { mode };

    if (mode === "books") {
      if ([...searchParams.keys()].some((key) => key !== "mode")) {
        return badRequest("Invalid query parameter");
      }
    } else if (mode === "chapters") {
      for (const key of searchParams.keys()) {
        if (!CHAPTER_KEYS.has(key)) return badRequest("Invalid query parameter");
      }

      const bookSlug = (searchParams.get("bookSlug") || "").trim();
      if (!BOOK_SLUGS.has(bookSlug)) {
        return badRequest("Invalid bookSlug");
      }

      const rawPaginate = searchParams.get("paginate");
      const rawPage = searchParams.get("page");
      const paginate =
        rawPaginate === null
          ? null
          : parseBoundedInt(rawPaginate, 1, MAX_PAGINATE_CHAPTERS);
      if (rawPaginate !== null && paginate === null) {
        return badRequest("Invalid pagination value");
      }
      const page = rawPage === null ? null : parseBoundedInt(rawPage, 1, MAX_PAGE);
      if (rawPage !== null && page === null) {
        return badRequest("Invalid page value");
      }

      params.bookSlug = bookSlug;
      if (paginate !== null) params.paginate = String(paginate);
      if (page !== null) params.page = String(page);
    } else if (mode === "hadiths") {
      for (const key of searchParams.keys()) {
        if (!HADITH_KEYS.has(key)) return badRequest("Invalid query parameter");
      }

      for (const key of ["hadithEnglish", "hadithUrdu", "hadithArabic"] as const) {
        const value = searchParams.get(key);
        if (value === null) continue;
        const trimmed = value.trim();
        if (!trimmed || trimmed.length > MAX_TEXT_LENGTH) {
          return badRequest(`Invalid ${key}`);
        }
        params[key] = trimmed;
      }

      const hadithNumber = searchParams.get("hadithNumber");
      if (hadithNumber !== null) {
        if (!/^\d{1,7}$/.test(hadithNumber) || Number(hadithNumber) < 1) {
          return badRequest("Invalid hadithNumber");
        }
        params.hadithNumber = hadithNumber;
      }

      const book = (searchParams.get("book") || "").trim();
      if (searchParams.has("book") && !BOOK_SLUGS.has(book)) {
        return badRequest("Invalid book");
      }
      if (book) params.book = book;

      const chapter = searchParams.get("chapter");
      if (chapter !== null) {
        if (!book || !getIndexedHadithChapter(book, chapter)) {
          return badRequest("Invalid chapter");
        }
        params.chapter = chapter;
      } else if (searchParams.has("chapter")) {
        return badRequest("Invalid chapter");
      }

      const status = searchParams.get("status");
      if (status !== null) {
        if (!HADITH_STATUSES.has(status)) {
          return badRequest("Invalid status");
        }
        params.status = status;
      }

      const rawPaginate = searchParams.get("paginate");
      const rawPage = searchParams.get("page");
      const paginate =
        rawPaginate === null
          ? null
          : parseBoundedInt(rawPaginate, 1, MAX_PAGINATE_HADITHS);
      if (rawPaginate !== null && paginate === null) {
        return badRequest("Invalid pagination value");
      }
      const page = rawPage === null ? null : parseBoundedInt(rawPage, 1, MAX_PAGE);
      if (rawPage !== null && page === null) {
        return badRequest("Invalid page value");
      }
      if (paginate !== null) params.paginate = String(paginate);
      if (page !== null) params.page = String(page);
    } else {
      return badRequest("Invalid mode");
    }

    const data = await fetchUpstreamHadith(params, {
      revalidate: HADITH_REVALIDATE_SECONDS,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": `public, s-maxage=${HADITH_REVALIDATE_SECONDS}, stale-while-revalidate=604800`,
      },
    });
  } catch (error) {
    if (error instanceof HadithUpstreamError) {
      logger.error("Hadith upstream request failed:", {
        status: error.status,
        body: error.body,
      });
      const unavailable = error.status === 429 || error.status === 503;
      const headers: Record<string, string> = {
        "Cache-Control": "no-store",
      };
      if (unavailable && error.retryAfterSec) {
        headers["Retry-After"] = String(error.retryAfterSec);
      }
      return NextResponse.json(
        { error: "Failed to fetch hadith data" },
        { status: unavailable ? 503 : 502, headers },
      );
    }
    logger.error("GET /api/hadith failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch hadith data" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
