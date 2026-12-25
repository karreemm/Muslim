import { NextResponse } from "next/server";
import { surahNames } from "@/constants/quranData";
import { tafsirBooks } from "@/lib/tafsir/books";
import { logger } from "@/lib/logger";
import { TAFSEER_CACHE_CONTROL } from "@/lib/tafsir/constants";
import {
  getTafsirAyah,
  getTafsirList,
  TafseerUpstreamError,
} from "@/lib/tafsir/upstream";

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
  let listRequest = false;
  let tafseerId = 0;
  let surahNumber = 0;
  let ayahNumber = 0;

  if (keys.length === 0) {
    listRequest = true;
  } else {
    if (keys.length !== 3) {
      return badRequest(
        "Provide either no parameters for the tafsir list, or tafseerId, surahNumber and ayahNumber.",
      );
    }

    const parsedTafseerId = parseStrictInt(searchParams.get("tafseerId"), 1, 1000);
    const parsedSurahNumber = parseStrictInt(searchParams.get("surahNumber"), 1, 114);
    const parsedAyahNumber = parseStrictInt(searchParams.get("ayahNumber"), 1, 300);

    if (!parsedTafseerId || !TAFSIR_IDS.has(parsedTafseerId)) {
      return badRequest("Invalid tafseerId");
    }
    if (!parsedSurahNumber) {
      return badRequest("Invalid surahNumber");
    }
    if (!parsedAyahNumber) {
      return badRequest("Invalid ayahNumber");
    }

    const surahMeta = surahNames[parsedSurahNumber - 1];
    if (!surahMeta || parsedAyahNumber > surahMeta.ayahs) {
      return badRequest("Ayah not found");
    }

    tafseerId = parsedTafseerId;
    surahNumber = parsedSurahNumber;
    ayahNumber = parsedAyahNumber;
  }

  try {
    const data = listRequest
      ? await getTafsirList()
      : await getTafsirAyah(tafseerId, surahNumber, ayahNumber);

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": TAFSEER_CACHE_CONTROL,
      },
    });
  } catch (error) {
    logger.error("Error in tafseer proxy:", error);
    const retryAfterSec =
      error instanceof TafseerUpstreamError ? error.retryAfterSec : 30;
    return NextResponse.json(
      { error: "Failed to fetch tafseer data" },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(retryAfterSec),
        },
      },
    );
  }
}
