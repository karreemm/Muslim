import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 800 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test("keeps a deep-linked ayah visible and restores the portrait font size", async ({
  page,
}) => {
  test.setTimeout(180_000);

  await page.goto("/ar/read-quran/surah/2?ayah=177", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector("#ayah-177-2", { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);

  const readState = () =>
    page.evaluate(() => {
      const target = document.querySelector("#ayah-177-2");
      const pageContent = document.querySelector("#page-27 .relative.z-10");
      if (!target || !pageContent) return null;
      const rect = target.getBoundingClientRect();
      return {
        fontSize: Number.parseFloat(getComputedStyle(pageContent).fontSize),
        top: rect.top,
        bottom: rect.bottom,
        visible: rect.top >= 0 && rect.bottom <= window.innerHeight,
      };
    });

  const portrait = await readState();
  expect(portrait).not.toBeNull();
  expect(portrait?.visible).toBe(true);

  await page.setViewportSize({ width: 800, height: 360 });
  await expect
    .poll(async () => (await readState())?.visible, { timeout: 10_000 })
    .toBe(true);

  await page.setViewportSize({ width: 360, height: 800 });

  // The restore is re-applied while the new layout settles (0/100/350/900ms
  // plus document.fonts.ready), so assert only after that window.
  await expect
    .poll(async () => (await readState())?.visible, { timeout: 10_000 })
    .toBe(true);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1600);

  const restored = await readState();
  expect(restored).not.toBeNull();
  expect(restored?.visible).toBe(true);
  expect(
    Math.abs((restored?.fontSize ?? 0) - (portrait?.fontSize ?? 0)),
  ).toBeLessThan(0.75);
});
