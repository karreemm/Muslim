export const DEFAULT_SITE_URL = "https://muslim-one.vercel.app";

/**
 * Single source of truth for the public origin. Set NEXT_PUBLIC_SITE_URL in
 * production (for example https://example.com) to update canonical URLs,
 * sitemap entries, share links, and metadata at once.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL
).replace(/\/+$/, "");

export const SITE_NAME = "Muslim";

export function absoluteSiteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${cleanPath}`;
}
