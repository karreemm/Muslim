import { NextResponse } from "next/server";
import { searchLocalQuran } from "@/utils/searchQuran";
import { logger } from "@/lib/logger";

const ALLOWED_PARAMS = new Set(["q", "surah", "page", "limit", "wholeWord"]);
const MAX_QUERY_LENGTH = 200;
const MIN_PAGE = 1;
const MAX_PAGE = 1000;
const MIN_LIMIT = 1;
const MAX_LIMIT = 100;

function badRequest(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function parseBoundedInt(
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number | null {
  if (raw === null) return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  for (const key of searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(key) || searchParams.getAll(key).length !== 1) {
      return badRequest("Invalid query parameter");
    }
  }

  const query = (searchParams.get("q") || "").trim();
  if (!query) {
    return badRequest("Search query is required");
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return badRequest("Search query is too long");
  }
  if (query.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").trim().length < 2) {
    return badRequest("Search query is too short. Use at least two characters.");
  }

  const rawSurah = searchParams.get("surah");
  let surah: "all" | number = "all";
  if (rawSurah !== null) {
    if (rawSurah !== "all") {
      if (!/^\d{1,3}$/.test(rawSurah)) {
        return badRequest("Invalid surah number");
      }
      const value = Number(rawSurah);
      if (value < 1 || value > 114) {
        return badRequest("Invalid surah number");
      }
      surah = value;
    }
  }

  const page = parseBoundedInt(searchParams.get("page"), 1, MIN_PAGE, MAX_PAGE);
  if (page === null) {
    return badRequest("Invalid page");
  }

  const limit = parseBoundedInt(searchParams.get("limit"), 20, MIN_LIMIT, MAX_LIMIT);
  if (limit === null) {
    return badRequest("Invalid limit");
  }

  const rawWholeWord = searchParams.get("wholeWord");
  let wholeWord = true;
  if (rawWholeWord !== null) {
    if (rawWholeWord !== "true" && rawWholeWord !== "false") {
      return badRequest("Invalid wholeWord value");
    }
    wholeWord = rawWholeWord === "true";
  }

  try {
    const results = searchLocalQuran(query, surah, page, limit, wholeWord);

    if (results.count === 0) {
      return NextResponse.json(results, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json(results, {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (error) {
    logger.error("Search error:", error);
    return NextResponse.json(
      { error: "Failed to search Quran" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
