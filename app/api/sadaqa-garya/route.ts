import { NextResponse } from "next/server";
import {
  createSadaqaRecord,
  readSadaqaRecordsBySlugs,
} from "@/lib/sadaqaGarya/sadaqaGaryaStore";
import { getClientIp, isRateLimited } from "@/lib/apiSecurity";
import { logger } from "@/lib/logger";
import {
  buildDeleteTokenCookieValue,
  deleteTokenCookieName,
  readDeleteTokenMapFromRequest,
} from "@/lib/sadaqaGarya/sadaqaDeleteCookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const tokens = readDeleteTokenMapFromRequest(req);
    // Only return memorials owned by this browser. Public memorial pages are
    // still available through `/api/sadaqa-garya/[slug]`.
    const ownedSlugs = Object.keys(tokens);
    const deceased =
      ownedSlugs.length === 0 ? [] : await readSadaqaRecordsBySlugs(ownedSlugs);

    return NextResponse.json(
      { deceased, ownedSlugs },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logger.error("GET /api/sadaqa-garya failed:", error);
    return NextResponse.json(
      { error: "Failed to load records" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = isRateLimited(`sadaqa:create:${ip}`, 8, 60_000);
  if (limit.limited) {
    return NextResponse.json(
      { error: "Too many requests. Try again soon." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "X-RateLimit-Remaining": String(limit.remaining),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const nameEn = typeof body?.nameEn === "string" ? body.nameEn.trim() : "";
  const nameAr = typeof body?.nameAr === "string" ? body.nameAr.trim() : "";
  if (!nameEn || !nameAr) {
    return NextResponse.json(
      { error: "nameEn and nameAr are required" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await createSadaqaRecord({
      nameEn,
      nameAr,
      messageEn: typeof body?.messageEn === "string" ? body.messageEn : "",
      messageAr: typeof body?.messageAr === "string" ? body.messageAr : "",
      slug: typeof body?.slug === "string" ? body.slug : undefined,
      indexable: body?.indexable === true,
    });

    const tokens = readDeleteTokenMapFromRequest(req);
    tokens[result.deceased.slug] = result.deleteToken;

    const response = NextResponse.json(
      { deceased: result.deceased, deleteToken: result.deleteToken },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set({
      name: deleteTokenCookieName(),
      value: buildDeleteTokenCookieValue(tokens),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return response;
  } catch (error) {
    logger.error("POST /api/sadaqa-garya failed:", error);
    return NextResponse.json(
      { error: "Failed to create record" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405, headers: { "Cache-Control": "no-store" } },
  );
}
