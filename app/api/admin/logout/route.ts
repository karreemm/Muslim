import { NextResponse } from "next/server";

import { INSIGHTS_COOKIE_NAME } from "@/lib/analytics/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let locale: "ar" | "en" = "en";
  const contentType = request.headers.get("content-type") || "";
  if (
    contentType.toLowerCase().includes("multipart/form-data") ||
    contentType.toLowerCase().includes("application/x-www-form-urlencoded")
  ) {
    const form = await request.formData().catch(() => null);
    if (form?.get("locale") === "ar") locale = "ar";
  }

  const response = NextResponse.redirect(
    new URL(`/${locale}/insights`, request.url),
    303,
  );
  response.cookies.set({
    name: INSIGHTS_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    secure:
      request.headers.get("x-forwarded-proto") === "https" ||
      new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 0,
  });
  return response;
}
