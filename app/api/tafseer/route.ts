import { NextResponse } from "next/server";
import { surahNames } from "@/constants/quranData";
import { logger } from "@/lib/logger";
import {
  TAFSEER_CACHE_CONTROL,
  TAFSEER_REVALIDATE_SECONDS,
} from "@/lib/tafsir/constants";

function parseIntParam(value: string | null, min: number, max: number) {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const tafseerId = parseIntParam(searchParams.get("tafseerId"), 1, 1000);
  const surahNumber = parseIntParam(searchParams.get("surahNumber"), 1, 114);
  const ayahNumber = parseIntParam(searchParams.get("ayahNumber"), 1, 300);
  const hasAnyParam = ["tafseerId", "surahNumber", "ayahNumber"].some((key) =>
    searchParams.has(key),
  );

  try {
    let url: string;
    if (!hasAnyParam) {
      url = "http://api.quran-tafseer.com/tafseer";
    } else if (tafseerId && surahNumber && ayahNumber) {
      const surahMeta = surahNames[surahNumber - 1];
      if (!surahMeta || ayahNumber > surahMeta.ayahs) {
        return NextResponse.json(
          { error: "Ayah not found" },
          { status: 404, headers: { "Cache-Control": "no-store" } },
        );
      }
      url = `http://api.quran-tafseer.com/tafseer/${tafseerId}/${surahNumber}/${ayahNumber}`;
    } else {
      return NextResponse.json(
        {
          error:
            "Invalid parameters. Provide either no parameters for list, or all three (tafseerId, surahNumber, ayahNumber) for specific tafseer.",
        },
        {
          status: 400,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }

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
