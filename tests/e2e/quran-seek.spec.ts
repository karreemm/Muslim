import { expect, test, type Page } from "@playwright/test";

const AYAH_ID = "ayah-177-2";
const TARGET_PAGE_ROUTE = "**/layout/pages/27.json*";
const HEADER_GAP = 16;

async function readAlignment(page: Page, ayahId: string) {
  return page.evaluate(
    ({ ayahId, gap }) => {
      const ayah = document.getElementById(ayahId);
      const controls = document.querySelector<HTMLElement>(
        "[data-quran-reading-controls]",
      );
      const loader = document.getElementById("app-loader");
      if (!ayah || !controls) return null;

      return {
        ayahTop: ayah.getBoundingClientRect().top,
        // The controls are sticky under the navbar, so their bottom edge is
        // the real top of the reading area.
        expectedTop: controls.getBoundingClientRect().bottom + gap,
        loaderVisible: loader?.getAttribute("data-visible") === "true",
        loaderHeld: loader?.getAttribute("data-held") === "true",
      };
    },
    { ayahId, gap: HEADER_GAP },
  );
}

async function expectTopAligned(page: Page, ayahId = AYAH_ID) {
  await expect
    .poll(
      async () => {
        const state = await readAlignment(page, ayahId);
        if (!state) return null;
        return Math.abs(state.ayahTop - state.expectedTop);
      },
      { timeout: 10_000 },
    )
    .toBeLessThanOrEqual(2);
}

async function expectInReadingViewport(page: Page, ayahId: string) {
  await expect
    .poll(
      async () => {
        const state = await page.evaluate((id) => {
          const ayah = document.getElementById(id);
          const controls = document.querySelector<HTMLElement>(
            "[data-quran-reading-controls]",
          );
          const player = document.querySelector<HTMLElement>(
            "[data-audio-player]",
          );
          if (!ayah || !controls) return null;
          return {
            ayahTop: ayah.getBoundingClientRect().top,
            expectedTop: controls.getBoundingClientRect().bottom + 16,
            playerTop: player
              ? player.getBoundingClientRect().top
              : window.innerHeight,
          };
        }, ayahId);
        if (!state) return false;
        return (
          state.ayahTop >= state.expectedTop - 2 &&
          state.ayahTop < state.playerTop - 16
        );
      },
      { timeout: 10_000 },
    )
    .toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test.describe("deep-linked ayah seek", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("holds the themed loader and lands the ayah at the top", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    // Keep the target page layout in flight long enough to observe the hold.
    await page.route(TARGET_PAGE_ROUTE, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });

    await page.goto("/ar/read-quran/surah/2?ayah=177", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-held",
      "true",
      { timeout: 10_000 },
    );
    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-visible",
      "true",
    );

    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-visible",
      "false",
      { timeout: 20_000 },
    );

    const state = await readAlignment(page, AYAH_ID);
    expect(state).not.toBeNull();
    expect(state?.loaderHeld).toBe(false);
    await expectTopAligned(page);

    // Pages around the target mount after the hold is released; the aligned
    // position must survive that reflow too.
    await page.waitForTimeout(500);
    await expectTopAligned(page);
  });

  test("keeps the ayah at the top on a narrow screen", async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/ar/read-quran/surah/2?ayah=177", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-visible",
      "false",
      { timeout: 30_000 },
    );

    await expectTopAligned(page);
    await page.waitForTimeout(500);
    await expectTopAligned(page);
  });

  test("covers the reader when navigating from saved ayahs", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    await page.addInitScript(() => {
      localStorage.setItem(
        "savedAyahs",
        JSON.stringify([
          {
            SurahNumber: 2,
            ayahNumberEn: 177,
            ayahNumberAr: "١٧٧",
            surahNameEn: "Al-Baqarah",
            surahNameAr: "البقرة",
            text: "وَإِذْ قَالَ إِبْرَاهِيمُ",
          },
        ]),
      );
    });

    await page.goto("/ar/saved-ayahs", { waitUntil: "domcontentloaded" });

    const goTo = page.getByRole("button", { name: "انتقل إلى" });
    await expect(goTo).toBeVisible({ timeout: 30_000 });

    // Sample the cover on every frame around the client navigation.
    await page.evaluate(() => {
      const samples: Array<{
        path: string;
        visible: string | null;
        held: string | null;
      }> = [];
      (window as unknown as { __readerSamples: typeof samples }).__readerSamples =
        samples;
      const startedAt = performance.now();
      const tick = () => {
        const loader = document.getElementById("app-loader");
        samples.push({
          path: `${location.pathname}${location.search}`,
          visible: loader?.getAttribute("data-visible") ?? null,
          held: loader?.getAttribute("data-held") ?? null,
        });
        if (performance.now() - startedAt < 10_000) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    await goTo.click();

    await expect(page).toHaveURL(/\/read-quran\/surah\/2\?ayah=177/, {
      timeout: 30_000,
    });
    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-visible",
      "false",
      { timeout: 30_000 },
    );
    await expectTopAligned(page);

    const samples = await page.evaluate(
      () =>
        (
          window as unknown as {
            __readerSamples?: Array<{
              path: string;
              visible: string | null;
              held: string | null;
            }>;
          }
        ).__readerSamples ?? [],
    );
    const firstReaderFrame = samples.find((sample) =>
      sample.path.includes("/read-quran/surah/2"),
    );
    // The very first painted reader frame must already be under the cover.
    expect(firstReaderFrame?.visible).toBe("true");
  });

  test("does not cover the reader for audio player seeks", async ({ page }) => {
    test.setTimeout(180_000);

    // Delay the target page so the initial deep-link hold is deterministic and
    // the observer below is only installed after it has fully released.
    await page.route(TARGET_PAGE_ROUTE, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });

    await page.goto("/ar/read-quran/surah/2?ayah=177", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator("#app-loader")).toHaveAttribute(
      "data-visible",
      "false",
      { timeout: 30_000 },
    );
    await expectTopAligned(page);

    // Record every cover change after the deep link has settled.
    await page.evaluate(() => {
      const loader = document.getElementById("app-loader");
      if (!loader) return;
      const seen: Array<{ visible: string | null; held: string | null }> = [];
      (window as unknown as { __loaderStates: typeof seen }).__loaderStates =
        seen;
      new MutationObserver(() => {
        seen.push({
          visible: loader.getAttribute("data-visible"),
          held: loader.getAttribute("data-held"),
        });
      }).observe(loader, {
        attributes: true,
        attributeFilter: ["data-visible", "data-held"],
      });
    });

    // Starting playback seeks the reader to the first ayah of the surah.
    await page.getByRole("button", { name: "استماع للسورة" }).click();
    await expectTopAligned(page, "ayah-1-2");

    const nextButton = page
      .locator('[title="الآية التالية"], [aria-label="الآية التالية"]')
      .last();
    await expect(nextButton).toBeEnabled({ timeout: 60_000 });
    await nextButton.click();
    // Player next/previous scrolls smoothly and does not force the ayah to
    // the top; it only has to stay inside the reading viewport.
    await expectInReadingViewport(page, "ayah-2-2");

    // Disabling follow lock lets the user scroll away; re-enabling it returns
    // the reader to the current playing ayah.
    await page
      .getByRole("button", { name: "إيقاف متابعة الآية الحالية" })
      .click();
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    await page.mouse.move(20, 300);
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "متابعة الآية الحالية" }).click();
    await expectTopAligned(page, "ayah-2-2");

    const states = await page.evaluate(
      () =>
        (
          window as unknown as {
            __loaderStates?: Array<{ visible: string | null; held: string | null }>;
          }
        ).__loaderStates ?? [],
    );
    expect(
      states.some((state) => state.visible === "true" || state.held === "true"),
    ).toBe(false);
  });
});
