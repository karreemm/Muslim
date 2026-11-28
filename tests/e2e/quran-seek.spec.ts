import { expect, test, type Page } from "@playwright/test";

const AYAH_ID = "ayah-177-2";
const TARGET_PAGE_ROUTE = "**/layout/pages/27.json*";
const HEADER_GAP = 16;

async function readAlignment(page: Page) {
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
    { ayahId: AYAH_ID, gap: HEADER_GAP },
  );
}

async function expectTopAligned(page: Page) {
  await expect
    .poll(
      async () => {
        const state = await readAlignment(page);
        if (!state) return null;
        return Math.abs(state.ayahTop - state.expectedTop);
      },
      { timeout: 10_000 },
    )
    .toBeLessThanOrEqual(2);
}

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

    const state = await readAlignment(page);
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
});
