import { expect, test, type Page } from "@playwright/test";

import { SHOW_ROUTE_QUOTES } from "../../constants/routeQuotes";

const routes = [
  "",
  "/read-quran",
  "/read-quran/surah/1",
  "/read-quran/juz/1",
  "/listen-quran",
  "/listen-quran/reciter/ar.alafasy",
  "/read-hadith",
  "/read-hadith/book/sahih-bukhari",
  "/read-hadith/book/sahih-bukhari/chapter/1",
  "/azkar",
  "/azkar/category/morning_azkar",
  "/prayer-times",
  "/qibla",
  "/radios",
  "/tasbeeh",
  "/search-ayah",
  "/generate-ayah-image",
  "/sadaqa-garya",
  "/sadaqat",
  "/saved-ayahs",
  "/favourites",
  "/this-page-does-not-exist",
];

const narrowRoutes = [
  "",
  "/read-quran",
  "/azkar",
  "/tasbeeh",
  "/qibla",
  "/sadaqa-garya",
  "/saved-ayahs",
  "/read-hadith/book/sahih-bukhari/chapter/1",
  "/read-quran/surah/1",
  "/radios",
  "/read-hadith",
];

const pageTitleRoutes = [
  "",
  "/read-quran",
  "/read-quran/surah/1",
  "/read-quran/juz/1",
  "/read-hadith",
  "/read-hadith/book/sahih-bukhari",
  "/read-hadith/book/sahih-bukhari/chapter/1",
  "/azkar",
  "/azkar/category/morning_azkar",
  "/listen-quran",
  "/listen-quran/reciter/ar.alafasy",
  "/tasbeeh",
  "/qibla",
  "/saved-ayahs",
  "/favourites",
  "/sadaqat",
  "/search-ayah",
  "/generate-ayah-image",
  "/radios",
  "/sadaqa-garya",
];

const subtitleRoutes = [
  "/read-quran",
  "/listen-quran",
  "/read-hadith",
  "/read-hadith/book/sahih-bukhari",
  "/read-hadith/book/sahih-bukhari/chapter/1",
  "/azkar",
  "/tasbeeh",
  "/qibla",
  "/saved-ayahs",
  "/favourites",
  "/sadaqat",
  "/search-ayah",
  "/generate-ayah-image",
  "/radios",
  "/sadaqa-garya",
];

const quoteRoutes = [
  "/read-quran",
  "/listen-quran",
  "/read-hadith",
  "/azkar",
  "/tasbeeh",
  "/prayer-times",
  "/qibla",
  "/radios",
  "/sadaqa-garya",
];

for (const locale of ["en", "ar"]) {
  test.describe(`${locale} route contract`, () => {
    for (const route of routes) {
      test(`${route || "/"}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`/${locale}${route}`, {
          waitUntil: "domcontentloaded",
        });

        const heading = page.locator("h1");
        await expect(heading).toHaveCount(1, { timeout: 20_000 });
        await expect(heading.first()).toBeVisible();

        // /sadaqa-garya needs Supabase. Without it the page swaps to the
        // error card after hydration, so form-specific checks do not apply.
        if (route === "/sadaqa-garya") {
          await page.waitForLoadState("networkidle").catch(() => {});
          await page.waitForTimeout(300);
        }
        const sadaqaUnavailable =
          route === "/sadaqa-garya" && (await page.locator("form").count()) === 0;

        const className = (await heading.first().getAttribute("class")) ?? "";
        expect(className, "h1 must use a type-* role").toMatch(/\btype-/);

        const headingText = (await heading.first().innerText()).trim();
        expect(headingText.length, "h1 must stay short").toBeLessThanOrEqual(60);

        if (pageTitleRoutes.includes(route) && route !== "" && !sadaqaUnavailable) {
          await expect
            .poll(
              async () => {
                try {
                  return await heading
                    .first()
                    .evaluate((element) => getComputedStyle(element).textAlign);
                } catch {
                  return "";
                }
              },
              { timeout: 5_000 },
            )
            .toBe("center");
        }

        if (subtitleRoutes.includes(route) && !sadaqaUnavailable) {
          const subtitle = await heading.first().evaluate((element) => {
            const sibling = element.nextElementSibling;
            return sibling?.tagName === "P" ? (sibling.textContent ?? "").trim() : "";
          });
          expect(subtitle.length, "page title must have a subtitle").toBeGreaterThan(0);
        }

        if (SHOW_ROUTE_QUOTES && quoteRoutes.includes(route) && !sadaqaUnavailable) {
          const quoteFont = await page
            .locator("figure blockquote")
            .first()
            .evaluate((element) => getComputedStyle(element).fontFamily);
          expect(quoteFont, "quote must use a Quran font").toMatch(/Amiri|p\d+-font/);
        }

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, "no horizontal overflow").toBeLessThanOrEqual(1);
      });
    }
  });
}

for (const locale of ["en", "ar"]) {
  test.describe(`${locale} title scale`, () => {
    test("page titles share one size", async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 1440, height: 900 });
      const sizes: Record<string, string> = {};

      for (const route of pageTitleRoutes.filter((route) => route !== "")) {
        await page.goto(`/${locale}${route}`, { waitUntil: "domcontentloaded" });

        if (route === "/sadaqa-garya") {
          await page.waitForLoadState("networkidle").catch(() => {});
          await page.waitForTimeout(300);
          if ((await page.locator("form").count()) === 0) continue;
        }

        const heading = page.locator("h1");
        await expect(heading).toHaveCount(1, { timeout: 20_000 });
        let fontSize = "";
        await expect
          .poll(
            async () => {
              try {
                fontSize = await heading
                  .first()
                  .evaluate((element) => getComputedStyle(element).fontSize);
              } catch {
                fontSize = "";
              }
              return fontSize;
            },
            { timeout: 5_000 },
          )
          .not.toBe("");
        sizes[route] = fontSize;
      }

      expect(
        new Set(Object.values(sizes)).size,
        `title sizes must match: ${JSON.stringify(sizes)}`,
      ).toBe(1);
    });

    test("page quotes use the mushaf page font", async ({ page }) => {
      test.skip(!SHOW_ROUTE_QUOTES, "route quotes are disabled in code");
      await page.goto(`/${locale}/read-quran`, { waitUntil: "domcontentloaded" });
      const ayah = page.locator("figure blockquote span.inline-block").first();
      await expect(ayah).toBeVisible({ timeout: 20_000 });

      await expect
        .poll(() => ayah.evaluate((element) => getComputedStyle(element).fontFamily), {
          timeout: 20_000,
        })
        .toMatch(/^"?p\d+-font/);
    });
  });
}

for (const width of [320, 768]) {
  test.describe(`${width}px route contract`, () => {
    for (const route of narrowRoutes) {
      test(`${route || "/"}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/en${route}`, { waitUntil: "domcontentloaded" });

        await expect(page.locator("h1")).toHaveCount(1, { timeout: 20_000 });

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, "no horizontal overflow").toBeLessThanOrEqual(1);
      });
    }
  });
}

const spacingRoutes = [
  "/prayer-times",
  "/qibla",
  "/azkar",
  "/read-quran",
  "/read-hadith",
  "/listen-quran",
  "/radios",
  "/tasbeeh",
  "/search-ayah",
  "/favourites",
  "/saved-ayahs",
  "/sadaqat",
  "/generate-ayah-image",
];

type FooterGap = {
  gap: number;
  paddingBottom: number;
};

async function waitForFooterGap(page: Page): Promise<FooterGap> {
  let spacing: FooterGap | null = null;
  await expect
    .poll(
      async () => {
        spacing = await page.evaluate(footerGap);
        return spacing !== null;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  if (!spacing) throw new Error("Footer spacing was not measurable");
  return spacing;
}

function footerGap() {
  const shell = document.querySelector<HTMLElement>("[data-page-shell]");
  const container = document.querySelector<HTMLElement>("[data-page-shell-container]");
  const footer = document.querySelector<HTMLElement>("footer");
  if (!shell || !container || !footer) return null;

  const children = Array.from(container.children).filter((child) => {
    const rect = child.getBoundingClientRect();
    const style = getComputedStyle(child);
    return rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
  });
  const last = children.at(-1);
  if (!last) return null;

  return {
    gap: footer.getBoundingClientRect().top - last.getBoundingClientRect().bottom,
    paddingBottom: Number.parseFloat(getComputedStyle(shell).paddingBottom),
  };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
    localStorage.setItem(
      "prayerLocation:v1",
      JSON.stringify({
        mode: "governorate",
        governorate: { en: "Cairo", ar: "القاهرة" },
        savedAt: 1,
      }),
    );
  });
});

test.describe("page spacing", () => {
  test("every standard page keeps bottom spacing above the footer", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of spacingRoutes) {
      await page.goto(`/en${route}`, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1")).toHaveCount(1, { timeout: 20_000 });
      await expect(page.locator("[data-page-shell]")).toHaveCount(1, {
        timeout: 20_000,
      });
      // Streaming can deliver the footer after the page heading, so wait for
      // the full shell before measuring the gap.
      await expect(page.locator("[data-page-shell-container]")).toHaveCount(1, {
        timeout: 20_000,
      });
      await expect(page.locator("footer")).toHaveCount(1, { timeout: 20_000 });

      const spacing = await waitForFooterGap(page);
      expect(
        spacing.paddingBottom,
        `${route} must keep PageShell's bottom padding`,
      ).toBeGreaterThanOrEqual(64);
    }
  });

  test("home and prayer times keep a normal gap above the footer", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of ["", "/prayer-times"]) {
      await page.goto(`/en${route}`, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1")).toHaveCount(1, { timeout: 20_000 });
      await expect(page.locator("[data-page-shell]")).toHaveCount(1, {
        timeout: 20_000,
      });
      await expect(page.locator("[data-page-shell-container]")).toHaveCount(1, {
        timeout: 20_000,
      });
      await expect(page.locator("footer")).toHaveCount(1, { timeout: 20_000 });

      const spacing = await waitForFooterGap(page);
      expect(spacing.gap, `${route || "/"} footer gap`).toBeGreaterThanOrEqual(48);
      // Prayer times loses the route-verse block when quotes are hidden, so it
      // has a slightly larger natural gap above the footer.
      const maxGap =
        route === "/prayer-times" && !SHOW_ROUTE_QUOTES ? 220 : 160;
      expect(spacing.gap, `${route || "/"} footer gap`).toBeLessThanOrEqual(maxGap);
    }
  });
});
