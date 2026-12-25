import { NextResponse } from "next/server";
import { surahNames } from "@/constants/quranData";
import { tafsirBooks } from "@/lib/tafsir/books";
import { logger } from "@/lib/logger";
import {
  TAFSEER_CACHE_CONTROL,
  TAFSEER_REVALIDATE_SECONDS,
} from "@/lib/tafsir/constants";

const ALLOWED_PARAMS = new Set(["tafseerId", "surahNumber", "ayahNumber"]);
const TAFSIR_IDS = new Set(tafsirBooks.map((book) => book.id));

function badRequest(message: string) {
  return NextResponse.json(
    { error: message },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}

function parseStrictInt(raw: string | null, min: number, max: number): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  for (const key of searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(key) || searchParams.getAll(key).length !== 1) {
      return badRequest("Invalid query parameter");
    }
  }

  const keys = [...searchParams.keys()];
  let url: string;

  if (keys.length === 0) {
    url = "http://api.quran-tafseer.com/tafseer";
  } else {
    if (keys.length !== 3) {
      return badRequest(
        "Provide either no parameters for the tafsir list, or tafseerId, surahNumber and ayahNumber.",
      );
    }

    const tafseerId = parseStrictInt(searchParams.get("tafseerId"), 1, 1000);
    const surahNumber = parseStrictInt(searchParams.get("surahNumber"), 1, 114);
    const ayahNumber = parseStrictInt(searchParams.get("ayahNumber"), 1, 300);

    if (!tafseerId || !TAFSIR_IDS.has(tafseerId)) {
      return badRequest("Invalid tafseerId");
    }
    if (!surahNumber) {
      return badRequest("Invalid surahNumber");
    }
    if (!ayahNumber) {
      return badRequest("Invalid ayahNumber");
    }

    const surahMeta = surahNames[surahNumber - 1];
    if (!surahMeta || ayahNumber > surahMeta.ayahs) {
      return badRequest("Ayah not found");
    }

    url = `http://api.quran-tafseer.com/tafseer/${tafseerId}/${surahNumber}/${ayahNumber}`;
  }

  try {
    let response: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const nextResponse = await fetch(url, {
          next: { revalidate: TAFSEER_REVALIDATE_SECONDS },
          signal: AbortSignal.timeout(15_000),
        });
        if (nextResponse.ok || nextResponse.status < 500) {
          response = nextResponse;
          break;
        }
        response = nextResponse;
      } catch {
        if (attempt === 1) throw new Error("Failed to reach tafseer API");
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    if (!response || !response.ok) {
      throw new Error(
        `Failed to fetch from tafseer API: ${response?.status ?? "network error"}`,
      );
    }

    const data = await response.json();

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": TAFSEER_CACHE_CONTROL,
      },
    });
  } catch (error) {
    logger.error("Error in tafseer proxy:", error);
    return NextResponse.json(
      { error: "Failed to fetch tafseer data" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
