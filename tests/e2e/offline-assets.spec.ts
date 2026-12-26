import { expect, test } from "@playwright/test";

import { QURAN_LAYOUT_VERSION } from "@/lib/quranLayout/generated";

const QURAN_OFFLINE_CACHE = `muslim-quran-offline-l${QURAN_LAYOUT_VERSION}-f1`;
const QURAN_PAGE_COUNT = 604;

test.skip(
  !process.env.E2E_BASE_URL,
  "Offline service worker tests require a production server via E2E_BASE_URL",
);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

async function waitForOfflineReaderRoute(
  page: import("@playwright/test").Page,
  route: string,
  timeout = 120_000,
) {
  await expect
    .poll(
      async () =>
        page.evaluate(async (targetRoute) => {
          if (!navigator.serviceWorker.controller) return false;
          const keys = await caches.keys();
          for (const key of keys) {
            if (!key.endsWith("-routes")) continue;
            const cache = await caches.open(key);
            const requests = await cache.keys();
            if (
              requests.some(
                (request) =>
                  new URL(request.url).pathname === targetRoute &&
                  new URL(request.url).origin === window.location.origin,
              )
            ) {
              return true;
            }
          }
          return false;
        }, route),
      { timeout },
    )
    .toBe(true);
}

test("normal browser visitor gets no service worker or caches", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);

  const state = await page.evaluate(async () => ({
    controller: Boolean(navigator.serviceWorker?.controller),
    registrations: navigator.serviceWorker
      ? (await navigator.serviceWorker.getRegistrations()).length
      : 0,
    caches: typeof caches === "undefined" ? [] : await caches.keys(),
  }));
  expect(state).toEqual({ controller: false, registrations: 0, caches: [] });
  await context.close();
});

test("installed standalone app primes core pages and navigates offline", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
    localStorage.setItem(
      "prayerLocation:v1",
      JSON.stringify({
        mode: "governorate",
        governorate: { en: "Cairo", ar: "Cairo" },
        savedAt: 1,
      }),
    );
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = ((query: string) => {
      if (query === "(display-mode: standalone)") {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      }
      return originalMatchMedia(query);
    }) as typeof window.matchMedia;
  });
  const page = await context.newPage();
  try {
    await page.goto("/en", { waitUntil: "domcontentloaded" });

    const expectedRoutes = [
      "/en",
      "/en/prayer-times",
      "/en/qibla",
      "/en/tasbeeh",
      "/en/azkar",
      "/en/azkar/parent/daily",
      "/en/azkar/category/tasabih",
      "/en/names-of-allah",
      "/en/search-ayah",
      "/en/saved-ayahs",
      "/en/favourites",
      "/en/khatmat",
      "/en/my-tafsir",
      "/en/about",
      "/en/privacy",
      "/en/sources",
      "/en/read-hadith",
      "/en/read-quran",
    ];

    await expect
      .poll(
        async () =>
          page.evaluate(async (routes) => {
            if (!navigator.serviceWorker?.controller) return false;
            const keys = await caches.keys();
            const routeKey = keys.find((key) => key.endsWith("-routes"));
            if (!routeKey) return false;
            const routeCache = await caches.open(routeKey);
            for (const route of routes) {
              if (!(await routeCache.match(route))) return false;
            }
            const assetCache = await caches.open("muslim-v2-assets");
            const manifestResponse = await fetch("/offline-assets.json", {
              cache: "no-store",
            });
            if (!manifestResponse.ok) return false;
            const manifest = (await manifestResponse.json()) as unknown;
            if (!Array.isArray(manifest)) return false;
            for (const url of manifest) {
              if (typeof url !== "string" || !url.startsWith("/_next/static/")) {
                continue;
              }
              if (/\.(?:map|ts|wasm)(?:\?|$)/i.test(url)) continue;
              if (
                url.includes("/ort") ||
                url.includes("engine.worker") ||
                url.includes("turbopack-worker")
              ) {
                continue;
              }
              if (!(await assetCache.match(url))) return false;
            }
            return Boolean(
              await caches.match("/data/search-quran/quran-index.json"),
            );
          }, expectedRoutes),
        { timeout: 120_000, intervals: [500] },
      )
      .toBe(true);

    await context.setOffline(true);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.dataset.offline === "1"),
      )
      .toBe(true);

    const bottomNav = page.getByRole("navigation", { name: "Bottom bar" });
    await bottomNav.getByRole("link", { name: "Prayer", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/prayer-times$/);
    await expect(page.locator("body")).toContainText("Cairo");
    await expect(page.locator("body")).toContainText("Fajr");

    await bottomNav.getByRole("link", { name: "More", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/more$/);

    await page.goto("/en/read-hadith", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("This feature needs internet")).toBeVisible();
    await expect(page.getByText(/works offline/i).first()).toBeVisible();
    await page
      .locator("[data-offline-works]")
      .getByRole("link", { name: "Home", exact: true })
      .click();
    await expect(page).toHaveURL(/\/en$/);
  } finally {
    await context.close();
  }
});

test("serves versioned layout and fonts from the configured or local asset base", async ({
  page,
}) => {
  const base = (process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? "").trim().replace(/\/+$/, "");

  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));

  const response = await page.goto("/en/read-quran/surah/1", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator("[data-quran-word]").first()).toBeVisible({
    timeout: 30_000,
  });

  const origin = new URL(page.url()).origin;
  const expectedBase = base || origin;
  const csp = response?.headers()["content-security-policy-report-only"] ?? "";
  const connectSources = csp.match(/connect-src ([^;]+)/)?.[1]?.split(/\s+/) ?? [];
  const fontSources = csp.match(/font-src ([^;]+)/)?.[1]?.split(/\s+/) ?? [];

  if (base) {
    const assetOrigin = new URL(base).origin;
    expect(connectSources).toContain(assetOrigin);
    expect(fontSources).toContain(assetOrigin);
  } else {
    expect(connectSources).toContain("'self'");
    expect(fontSources).toContain("'self'");
  }

  expect(
    requested.some((url) => url.startsWith(`${expectedBase}/layout/index.json?v=`)),
  ).toBe(true);
  expect(
    requested.some((url) => url.startsWith(`${expectedBase}/fonts/pages/p1.woff2?v=1`)),
  ).toBe(true);
});

test("keeps existing same-origin offline downloads readable offline after switching asset base", async ({
  page,
  context,
}) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    localStorage.setItem("offlineModeEnabled:v1", "1");
  });
  await page.goto("/en/read-quran/surah/1", { waitUntil: "domcontentloaded" });
  const origin = new URL(page.url()).origin;

  await page.evaluate(
    async ({ version, offlineCache, legacyOrigin, pageCount }) => {
      const cache = await caches.open(offlineCache);
      const fetchLocal = async (path: string) => {
        const response = await fetch(`${legacyOrigin}${path}`);
        if (!response.ok) throw new Error(`Failed local fetch ${path}`);
        return new Response(await response.arrayBuffer(), {
          status: response.status,
          headers: {
            "content-type":
              response.headers.get("content-type") ?? "application/octet-stream",
          },
        });
      };

      const actual = new Map<string, Response>();
      actual.set(
        `/layout/index.json?v=${version}`,
        await fetchLocal(`/layout/index.json?v=${version}`),
      );
      actual.set(
        `/layout/pages/1.json?v=${version}`,
        await fetchLocal(`/layout/pages/1.json?v=${version}`),
      );
      actual.set(
        `/layout/pages/2.json?v=${version}`,
        await fetchLocal(`/layout/pages/2.json?v=${version}`),
      );
      actual.set(
        `/fonts/pages/p1.woff2?v=1`,
        await fetchLocal(`/fonts/pages/p1.woff2?v=1`),
      );
      actual.set(
        `/fonts/surah-names/sura_names.woff2?v=1`,
        await fetchLocal(`/fonts/surah-names/sura_names.woff2?v=1`),
      );

      const entries: Array<{ path: string; type: string }> = [
        { path: `/layout/index.json?v=${version}`, type: "application/json" },
        {
          path: `/fonts/surah-names/sura_names.woff2?v=1`,
          type: "font/woff2",
        },
      ];
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        entries.push({
          path: `/layout/pages/${pageNumber}.json?v=${version}`,
          type: "application/json",
        });
        entries.push({
          path: `/fonts/pages/p${pageNumber}.woff2?v=1`,
          type: "font/woff2",
        });
      }

      await Promise.all(
        entries.map(async ({ path, type }) => {
          const response =
            actual.get(path) ??
            new Response("", {
              status: 200,
              headers: { "content-type": type },
            });
          await cache.put(new URL(path, legacyOrigin).href, response);
        }),
      );

      localStorage.setItem("offlineModeEnabled:v1", "1");
    },
    {
      version: QURAN_LAYOUT_VERSION,
      offlineCache: QURAN_OFFLINE_CACHE,
      legacyOrigin: origin,
      pageCount: QURAN_PAGE_COUNT,
    },
  );

  // Reload online so the opt-in worker takes over and primes the reader shell.
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForOfflineReaderRoute(page, "/en/read-quran/surah/1");

  await context.setOffline(true);
  await page.goto("/en/read-quran/surah/1", { waitUntil: "domcontentloaded" });

  await expect(page.locator("[data-quran-word]").first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Download Quran for offline reading")).toHaveCount(0);
});

test("downloads Quran layout and fonts and reads offline", async ({ page, context }) => {
  test.setTimeout(300_000);
  await page.goto("/en", { waitUntil: "domcontentloaded" });

  await page.getByRole("button", { name: "Downloads", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const quranCard = dialog.locator("[data-offline-quran-card]");
  await expect(quranCard).toContainText("The Holy Quran (Complete)");
  await expect(quranCard).toContainText("120 MB");
  await expect(quranCard.getByRole("button")).toHaveCount(1);
  const download = dialog.getByRole("button", {
    name: "Download",
    exact: true,
  });
  await expect(download).toBeVisible();
  await download.click();

  await expect(quranCard.locator("[data-offline-quran-progress]")).toBeVisible({
    timeout: 10_000,
  });
  await expect(quranCard.locator("[data-offline-quran-percent]")).toContainText(
    "%",
  );
  await expect(
    dialog.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeVisible();

  await expect(dialog.getByRole("button", { name: "Delete", exact: true })).toBeVisible({
    timeout: 240_000,
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await waitForOfflineReaderRoute(page, "/en/read-quran/surah/1", 120_000);

  await context.setOffline(true);
  await page.goto("/en/read-quran/surah/1", { waitUntil: "domcontentloaded" });

  await expect(page.locator("[data-quran-word]").first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Download Quran for offline reading")).toHaveCount(0);
});
