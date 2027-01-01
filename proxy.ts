import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  LANGUAGE_COOKIE,
  defaultLocale,
  isLocale,
  type Locale,
} from "@/lib/i18n";
import {
  BOTTOM_NAV_COOKIE,
  BOTTOM_NAV_MOBILE,
} from "@/lib/navigationCookie";

const MORE_PATH = /^\/(ar|en)\/more\/?$/;
const LEGACY_QURAN_AYAH_PATH = /^\/quran\/(\d{1,3})\/(\d{1,3})\/?$/;

function localeFromPath(pathname: string): Locale | null {
  const segment = pathname.split("/")[1];
  return isLocale(segment) ? segment : null;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const legacyQuran = pathname.match(LEGACY_QURAN_AYAH_PATH);
  if (legacyQuran) {
    const surah = Number(legacyQuran[1]);
    const ayah = Number(legacyQuran[2]);
    if (surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286) {
      const cookieLocale = request.cookies.get(LANGUAGE_COOKIE)?.value;
      const locale: Locale = isLocale(cookieLocale)
        ? cookieLocale
        : defaultLocale;
      const redirectUrl = new URL(
        `/${locale}/read-quran/surah/${surah}?ayah=${ayah}`,
        request.url,
      );
      const response = NextResponse.redirect(redirectUrl, 308);
      response.cookies.set(LANGUAGE_COOKIE, locale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      return response;
    }
  }

  const pathLocale = localeFromPath(pathname);

  if (pathLocale) {
    // `/more` only exists for devices that render the mobile bottom bar. The
    // client sets this cookie from a media query; a missing/desktop value
    // sends the request back home instead of rendering a dead-end page.
    if (
      MORE_PATH.test(pathname) &&
      request.cookies.get(BOTTOM_NAV_COOKIE)?.value !== BOTTOM_NAV_MOBILE
    ) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = `/${pathLocale}`;
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl, 307);
    }

    // Expose the resolved locale to special pages such as `global-not-found`,
    // which render outside the localized root layout.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-locale", pathLocale);

    // Do not set the language cookie here. LanguageContext keeps it in sync
    // on the client, and keeping public HTML free of Set-Cookie makes it
    // cacheable at the CDN edge.
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const cookieLocale = request.cookies.get(LANGUAGE_COOKIE)?.value;
  const locale: Locale = isLocale(cookieLocale) ? cookieLocale : defaultLocale;

  // Drop an unsupported two-letter locale segment (e.g. `/fr/read-quran`)
  // and re-home the path under a supported locale.
  const firstSegment = pathname.split("/")[1];
  const pathWithoutUnsupportedLocale = /^[a-z]{2}$/i.test(firstSegment)
    ? pathname.slice(3) || "/"
    : pathname;

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = `/${locale}${
    pathWithoutUnsupportedLocale === "/" ? "" : pathWithoutUnsupportedLocale
  }`;
  redirectUrl.search = search;

  const response = NextResponse.redirect(redirectUrl, 307);
  response.cookies.set(LANGUAGE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/ar/more",
    "/ar/more/:path*",
    "/en/more",
    "/en/more/:path*",
    /*
     * Only run for unprefixed paths (root, legacy links, unsupported
     * locales). Localized public pages other than `/more` are served without
     * proxy overhead so their HTML can be cached at the CDN edge.
     */
    "/((?!api|_next/static|_next/image|_vercel|tilawa|ar/|en/|ar$|en$|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|llms.txt|offline.html|.*\\.(?:png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|eot|css|js|mjs|map|json|txt|xml|webmanifest|onnx|wasm)$).*)",
  ],
};
