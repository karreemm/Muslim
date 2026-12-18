import { NextResponse } from "next/server";
import { z } from "zod";

import { getClientIp, isRateLimited } from "@/lib/apiSecurity";
import {
  ANALYTICS_EVENT_NAMES,
  featureForEvent,
  normalizeAnalyticsPath,
  sanitizeAnalyticsMetadata,
} from "@/lib/analytics/shared";
import {
  getAnalyticsServerConfig,
  getCountryFromHeaders,
  hashAnalyticsValue,
  insertAnalyticsEvent,
  isBotUserAgent,
} from "@/lib/analytics/server";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 4096;

const analyticsEventSchema = z
  .object({
    name: z.enum(ANALYTICS_EVENT_NAMES),
    visitorId: z
      .string()
      .min(8)
      .max(80)
      .regex(/^[A-Za-z0-9_-]+$/),
    sessionId: z
      .string()
      .min(8)
      .max(80)
      .regex(/^[A-Za-z0-9_-]+$/),
    path: z.string().min(1).max(300),
    deviceType: z.enum(["mobile", "tablet", "desktop"]).optional(),
    isPwa: z.boolean().optional(),
    metadata: z.unknown().optional(),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = isRateLimited(`analytics:${ip}`, 180, 60_000);
  if (limit.limited) {
    return new NextResponse(null, { status: 204 });
  }

  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    return new NextResponse(null, { status: 204 });
  }

  if (isBotUserAgent(request.headers.get("user-agent"))) {
    return new NextResponse(null, { status: 204 });
  }

  const config = getAnalyticsServerConfig();
  if (!config) {
    return new NextResponse(null, { status: 204 });
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return new NextResponse(null, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const validated = analyticsEventSchema.safeParse(parsed);
  if (!validated.success) {
    return new NextResponse(null, { status: 400 });
  }

  const { name, visitorId, sessionId, path, deviceType, isPwa, metadata } = validated.data;
  const normalized = normalizeAnalyticsPath(path);

  // Never record the private insights dashboard itself.
  if (normalized.path === "/insights" || normalized.path.startsWith("/insights/")) {
    return new NextResponse(null, { status: 204 });
  }

  const metadataRecord = sanitizeAnalyticsMetadata(metadata);

  try {
    await insertAnalyticsEvent({
      event_name: name,
      feature: featureForEvent(name, normalized.path),
      visitor_hash: hashAnalyticsValue(visitorId, config.hashSalt),
      session_hash: hashAnalyticsValue(sessionId, config.hashSalt),
      page_path: normalized.path,
      locale: normalized.locale,
      device_type: deviceType ?? "desktop",
      is_pwa: isPwa ?? false,
      country: getCountryFromHeaders(request.headers),
      metadata: metadataRecord,
    });
  } catch (error) {
    logger.error("POST /api/analytics/collect failed", error);
  }

  return new NextResponse(null, { status: 204 });
}
