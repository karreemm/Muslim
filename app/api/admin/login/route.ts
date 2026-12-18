import { NextResponse } from "next/server";

import { getClientIp, isRateLimited } from "@/lib/apiSecurity";
import {
  createInsightsSessionToken,
  getInsightsAdminConfig,
  INSIGHTS_COOKIE_NAME,
  INSIGHTS_SESSION_TTL_SECONDS,
  verifyInsightsPassword,
} from "@/lib/analytics/server";

export const runtime = "nodejs";

function requestedLocale(value: FormDataEntryValue | null): "ar" | "en" {
  return value === "ar" ? "ar" : "en";
}

function redirectToInsights(
  request: Request,
  locale: "ar" | "en",
  error?: string,
): NextResponse {
  const url = new URL(`/${locale}/insights`, request.url);
  if (error) url.searchParams.set("error", error);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = isRateLimited(`insights-login:${ip}`, 10, 15 * 60_000);

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("multipart/form-data") && !contentType.toLowerCase().includes("application/x-www-form-urlencoded")) {
    return new NextResponse(null, { status: 415 });
  }

  const form = await request.formData().catch(() => null);
  const locale = requestedLocale(form?.get("locale") ?? null);

  if (!form) return redirectToInsights(request, locale, "invalid");
  if (limit.limited) return redirectToInsights(request, locale, "rate");

  const config = getInsightsAdminConfig();
  if (!config) return redirectToInsights(request, locale, "config");

  const password = String(form.get("password") || "").slice(0, 256);
  if (!verifyInsightsPassword(password, config.password)) {
    return redirectToInsights(request, locale, "invalid");
  }

  const token = createInsightsSessionToken(config.sessionSecret);
  const response = redirectToInsights(request, locale);
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    new URL(request.url).protocol === "https:";
  response.cookies.set({
    name: INSIGHTS_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "strict",
    secure: isHttps,
    path: "/",
    maxAge: INSIGHTS_SESSION_TTL_SECONDS,
  });
  return response;
}
