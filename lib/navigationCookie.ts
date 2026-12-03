/**
 * Cookie set by the client when the viewport can show the mobile bottom bar.
 * The proxy (Next.js 16's middleware file) uses it to keep `/more` mobile-only.
 */
export const BOTTOM_NAV_COOKIE = "bottom_nav";
export const BOTTOM_NAV_MOBILE = "1";
export const BOTTOM_NAV_DESKTOP = "0";
