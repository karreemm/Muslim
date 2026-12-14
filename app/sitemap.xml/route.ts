import { NextResponse } from "next/server";
import { renderSitemapIndex } from "@/lib/seo/sitemap";

export const dynamic = "force-static";

export function GET() {
  return new NextResponse(renderSitemapIndex(), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
