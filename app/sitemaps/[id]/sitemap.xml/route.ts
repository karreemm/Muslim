import { NextResponse } from "next/server";
import {
  SITEMAP_IDS,
  getSitemapChunk,
  renderUrlset,
} from "@/lib/seo/sitemap";

export const revalidate = 3600;

export function generateStaticParams() {
  return SITEMAP_IDS.map((id) => ({ id }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const entries = await getSitemapChunk(id);

  if (!entries) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(renderUrlset(entries), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
