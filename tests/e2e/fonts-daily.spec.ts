import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

test("surah names use the loaded surahnames ligature font", async ({ page }) => {
  await page.goto("/en/read-quran", { waitUntil: "domcontentloaded" });

  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = await document.fonts.load("16px surahnames", "001surah");
    const glyph = document.querySelector(".surah-name-glyph");
    const faces = Array.from(document.fonts)
      .filter((face) => face.family.includes("surahnames"))
      .map((face) => ({ family: face.family, status: face.status }));
    return {
      loadedCount: loaded.length,
      faces,
      fontFamily: glyph ? getComputedStyle(glyph).fontFamily : "",
      fontStatus: document.fonts.status,
      width: glyph ? glyph.getBoundingClientRect().width : 0,
    };
  });

  expect(result.faces.some((face) => face.status === "loaded")).toBe(true);
  expect(result.loadedCount).toBeGreaterThan(0);
  expect(result.fontFamily).toContain("surahnames");
  expect(result.fontStatus).toBe("loaded");
  expect(result.width).toBeGreaterThan(0);
});

test("daily azkar cards show no counter", async ({ page }) => {
  await page.goto("/en/daily/zekr/quran_duas:1", {
    waitUntil: "domcontentloaded",
  });

  const card = page.locator('[data-daily-card="zekr"]');
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.locator("[data-segment-meta]")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Increase count" })).toHaveCount(0);
});
