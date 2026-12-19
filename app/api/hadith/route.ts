import { NextResponse } from "next/server";
import { fetchUpstreamHadith, HadithUpstreamError } from "@/lib/hadith/serverApi";
import { HADITH_REVALIDATE_SECONDS } from "@/lib/hadith/constants";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = (searchParams.get("mode") || "").trim();

    if (!mode) {
      return NextResponse.json({ error: "mode is required" }, { status: 400 });
    }

    const params: Record<string, string | undefined> = { mode };

    if (mode === "chapters") {
      const bookSlug = (searchParams.get("bookSlug") || "").trim();
      if (!bookSlug) {
        return NextResponse.json({ error: "bookSlug is required" }, { status: 400 });
      }
      const paginate = searchParams.get("paginate");
      const page = searchParams.get("page");
      if (paginate && !/^\d+$/.test(paginate)) {
        return NextResponse.json({ error: "Invalid pagination value" }, { status: 400 });
      }
      if (page && !/^\d+$/.test(page)) {
        return NextResponse.json({ error: "Invalid page value" }, { status: 400 });
      }
      params.bookSlug = bookSlug;
      if (paginate) params.paginate = paginate;
      if (page) params.page = page;
    } else if (mode === "hadiths") {
      for (const key of [
        "hadithEnglish",
        "hadithUrdu",
        "hadithArabic",
        "hadithNumber",
        "book",
        "chapter",
        "status",
        "paginate",
        "page",
      ]) {
        const value = searchParams.get(key);
        if (value !== null && value !== "") params[key] = value;
      }
    } else if (mode !== "books") {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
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
      return NextResponse.json(
        { error: "Failed to fetch hadith data" },
        { status: 502 },
      );
    }
    logger.error("GET /api/hadith failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch hadith data" },
      { status: 500 },
    );
  }
}
