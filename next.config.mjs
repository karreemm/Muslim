const isProduction = process.env.NODE_ENV === "production";

function urlOrigin(raw) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
  } catch {
    // Relative URLs (default /tilawa/v3/) need no CSP entry.
  }
  return null;
}

function recitationAssetOrigin() {
  return urlOrigin((process.env.NEXT_PUBLIC_RECITATION_ASSET_BASE || "").trim());
}

function publicAssetOrigin() {
  return urlOrigin((process.env.NEXT_PUBLIC_ASSET_BASE_URL || "").trim());
}

function recitationOrtOrigin() {
  const explicit = urlOrigin((process.env.NEXT_PUBLIC_RECITATION_ORT_BASE || "").trim());
  if (explicit) return explicit;
  return recitationAssetOrigin() ? "https://cdn.jsdelivr.net" : null;
}

const externalAssetOrigin = publicAssetOrigin();
const externalRecitationOrigins = Array.from(
  new Set(
    [recitationAssetOrigin(), recitationOrtOrigin()].filter(Boolean),
  ),
);
const scriptSources = [
  "'self'",
  "'unsafe-inline'",
  "'wasm-unsafe-eval'",
  ...(isProduction ? [] : ["'unsafe-eval'"]),
  ...externalRecitationOrigins,
].join(" ");
const connectSources = [
  "'self'",
  "https://api.quran.com",
  "https://api.alquran.cloud",
  "https://api.bigdatacloud.net",
  "https://cdn.islamic.network",
  "https://www.everyayah.com",
  "https://cdn.mp3quran.net",
  "https://server15.mp3quran.net",
  "https://server8.mp3quran.net",
  "https://backup.qurango.net",
  "https://qurango.net",
  ...externalRecitationOrigins,
  ...(externalAssetOrigin ? [externalAssetOrigin] : []),
].join(" ");

const externalFontOrigins = Array.from(
  new Set([externalAssetOrigin, ...externalRecitationOrigins].filter(Boolean)),
);

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSources}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `font-src ${["'self'", ...externalFontOrigins].join(" ")}`,
  "media-src 'self' blob: https://cdn.islamic.network https://www.everyayah.com https://cdn.mp3quran.net https://server15.mp3quran.net https://server8.mp3quran.net https://backup.qurango.net https://qurango.net https://audio.qurancdn.com",
  `connect-src ${connectSources}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  "report-uri /api/csp-report",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  compiler: {
    removeConsole: isProduction ? { exclude: ["error", "warn"] } : false,
  },
  images: {
    formats: ["image/webp"],
  },
  experimental: {
    globalNotFound: true,
  },
  turbopack: {
    resolveAlias: {
      // Tilawa imports the all-backends bundle. The app only runs WASM, and
      // the JSEP/WebGPU build hangs during warm-up inside a worker without
      // cross-origin isolation. Use the smaller WASM-only entry instead.
      "onnxruntime-web/all": "onnxruntime-web/wasm",
    },
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "muslim-one.vercel.app" }],
        destination: "https://muslim-app.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.muslim-app.com" }],
        destination: "https://muslim-app.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy-Report-Only",
            value: contentSecurityPolicy,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(self), geolocation=(self), payment=(), usb=(), clipboard-write=(self)",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "X-Permitted-Cross-Domain-Policies",
            value: "none",
          },
        ],
      },
      {
        source: "/tilawa/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        has: [{ type: "query", key: "v" }],
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        missing: [{ type: "query", key: "v" }],
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, must-revalidate",
          },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      // Vercel ignores query strings for static-file cache keys but includes
      // the deployment URL; see docs/operations.md for the layout cache.
      {
        source: "/layout/:path*",
        missing: [{ type: "query", key: "v" }],
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, must-revalidate",
          },
        ],
      },
      {
        source: "/layout/:path*",
        has: [{ type: "query", key: "v" }],
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/data/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
