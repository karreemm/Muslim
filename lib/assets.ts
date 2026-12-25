/**
 * Resolve the optional public asset origin for versioned Quran layout JSON
 * and page fonts. An empty or invalid base falls back to local same-origin
 * paths so the app still works without a CDN configured.
 */
export function normalizeAssetBaseUrl(raw: string | undefined | null): string {
  const value = (raw ?? "").trim().replace(/\/+$/, "");
  if (!value || value === "/") return "";
  if (!/^https?:\/\//i.test(value)) return "";
  try {
    const url = new URL(value);
    const pathname = url.pathname.replace(/\/+$/, "");
    return `${url.origin}${pathname}`;
  } catch {
    return "";
  }
}

const RAW_ASSET_BASE_URL = process.env.NEXT_PUBLIC_ASSET_BASE_URL;

export const ASSET_BASE_URL = normalizeAssetBaseUrl(RAW_ASSET_BASE_URL);

function normalizeAssetPath(pathname: string): string {
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

export function resolveAssetUrl(
  pathname: string,
  baseUrl: string | undefined | null = RAW_ASSET_BASE_URL,
): string {
  const path = normalizeAssetPath(pathname);
  const base = normalizeAssetBaseUrl(baseUrl);
  return base ? `${base}${path}` : path;
}

export function assetUrl(pathname: string): string {
  return resolveAssetUrl(pathname);
}

/** Convert an external asset URL back to its local same-origin path. */
export function localAssetUrl(
  url: string,
  baseUrl: string | undefined | null = RAW_ASSET_BASE_URL,
): string {
  const base = normalizeAssetBaseUrl(baseUrl);
  if (!base || !url.startsWith(`${base}/`)) return url;
  return url.slice(base.length);
}

export function fontSourceList(
  primaryUrl: string,
  fallbackUrl = localAssetUrl(primaryUrl),
): string {
  const sources = [`url('${primaryUrl}') format('woff2')`];
  if (fallbackUrl && fallbackUrl !== primaryUrl) {
    sources.push(`url('${fallbackUrl}') format('woff2')`);
  }
  return sources.join(", ");
}
