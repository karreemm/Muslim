import { expect, test } from "@playwright/test";

const STORAGE_KEY = "quranPagesPerView";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test.describe("Quran reader page view", () => {
  test("shows consecutive surah pages side by side on desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/read-quran/surah/2", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#page-2")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("#page-3")).toBeVisible({ timeout: 20_000 });

    const first = await page.locator("#page-2").boundingBox();
    const second = await page.locator("#page-3").boundingBox();

    expect(first, "first page must render").not.toBeNull();
    expect(second, "second page must render").not.toBeNull();
    // Consecutive pages 2 and 3 share a row; in RTL page 2 is on the right.
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(4);
    expect(first!.x).toBeGreaterThan(second!.x);
    expect(first!.width).toBeGreaterThan(300);

    // The spread uses the same content width as the navbar/reading toolbar.
    const grid = await page.locator(".quran-pages-grid").boundingBox();
    const controls = await page
      .locator("[data-quran-reading-controls] > div")
      .boundingBox();
    expect(grid).not.toBeNull();
    expect(controls).not.toBeNull();
    expect(Math.abs(grid!.x - controls!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(grid!.width - controls!.width)).toBeLessThanOrEqual(1);
  });

  test("keeps a stretched page number at the bottom of the page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Deep-link to the final ayah so the short final page is force-mounted.
    await page.goto("/en/read-quran/surah/2?ayah=286", {
      waitUntil: "domcontentloaded",
    });

    // Page 49 is the short final page of Al-Baqarah, paired with a full page.
    const slot = page.locator("#page-49");
    const number = slot.locator("[data-quran-page-number]");
    await expect(number).toBeVisible({ timeout: 20_000 });

    await expect
      .poll(
        async () => {
          const card = await slot.locator(":scope > div").boundingBox();
          const numberBox = await number.boundingBox();
          if (!card || !numberBox) return Number.POSITIVE_INFINITY;
          return card.y + card.height - (numberBox.y + numberBox.height);
        },
        { timeout: 20_000 },
      )
      .toBeLessThanOrEqual(36);
  });

  test("switches to one page and remembers the choice", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/read-quran/surah/2", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#page-2")).toBeVisible({ timeout: 20_000 });

    const onePage = page.getByRole("button", { name: "Single page" });
    await expect(onePage).toHaveAttribute("aria-pressed", "false");
    await onePage.click();

    await expect(onePage).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () => {
        const first = await page.locator("#page-2").boundingBox();
        const second = await page.locator("#page-3").boundingBox();
        return Boolean(
          first &&
            second &&
            Math.abs(first.x - second.x) < 2 &&
            second.y > first.y,
        );
      })
      .toBe(true);

    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY))
      .toBe("1");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("button", { name: "Single page" }),
    ).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  });

  test("shows juz pages two at a time on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/read-quran/juz/1", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#page-1")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("#page-2")).toBeVisible({ timeout: 20_000 });

    const first = await page.locator("#page-1").boundingBox();
    const second = await page.locator("#page-2").boundingBox();

    expect(first, "first juz page must render").not.toBeNull();
    expect(second, "second juz page must render").not.toBeNull();
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(4);
    expect(first!.x).toBeGreaterThan(second!.x);
  });

  test("keeps one column on mobile and hides the toggle", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/read-quran/surah/2", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#page-2")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("#page-3")).toBeVisible({ timeout: 20_000 });

    const first = await page.locator("#page-2").boundingBox();
    const second = await page.locator("#page-3").boundingBox();

    expect(first, "first mobile page must render").not.toBeNull();
    expect(second, "second mobile page must render").not.toBeNull();
    expect(Math.abs(first!.x - second!.x)).toBeLessThan(2);
    expect(second!.y).toBeGreaterThan(first!.y);

    await expect(
      page.getByRole("button", { name: "Two pages" }),
    ).toBeHidden();
  });

  test("hides the page-view toggle for a single-page surah", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/read-quran/surah/1", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("#page-1")).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("button", { name: "Single page" }),
    ).toHaveCount(0);

    const grid = await page.locator(".quran-pages-grid").boundingBox();
    const card = await page.locator("#page-1 > div").boundingBox();
    expect(grid).not.toBeNull();
    expect(card).not.toBeNull();
    expect(
      Math.abs(
        card!.x + card!.width / 2 - (grid!.x + grid!.width / 2),
      ),
    ).toBeLessThanOrEqual(2);
  });

  test("centers partial image-export lines and hides page numbers", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/generate-ayah-image?surah=2&ayah=160", {
      waitUntil: "domcontentloaded",
    });

    await expect(page.locator("[data-quran-line]").first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Show page number")).toHaveCount(0);
    await expect(page.locator("[data-quran-page-number]")).toHaveCount(0);
    await expect(
      page.locator('[data-quran-line][data-line-centered="true"]').first(),
    ).toBeVisible();
  });
});
