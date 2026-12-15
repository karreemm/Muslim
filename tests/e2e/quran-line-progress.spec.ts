import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 800 } });

async function readLineProgress(page: Page) {
  return page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>(
      ".fixed.z-30.h-1 > div",
    );
    const lines = [...document.querySelectorAll<HTMLElement>("[data-quran-line]")];
    let ordinal = -1;
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const rect = lines[index].getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const pageElement = lines[index].closest<HTMLElement>('[id^="page-"]');
      const pageLines = [
        ...(pageElement?.querySelectorAll<HTMLElement>("[data-quran-line]") ?? []),
      ];
      ordinal = pageLines.indexOf(lines[index]);
      break;
    }
    return {
      barWidth: bar ? Number.parseFloat(bar.style.width) : null,
      ordinal,
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test("updates the reading progress by the last visible line", async ({ page }) => {
  test.setTimeout(180_000);

  await page.goto("/ar/read-quran/surah/81?ayah=1", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector("#page-586 .relative.z-10", { timeout: 120_000 });
  await expect(page.locator("#app-loader")).toHaveAttribute(
    "data-visible",
    "false",
    { timeout: 30_000 },
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);

  const surahLineCount = 12; // At-Takwir, page 586
  const top = await readLineProgress(page);
  expect(top.ordinal).toBeGreaterThanOrEqual(0);
  expect(top.barWidth).not.toBeNull();
  expect(
    Math.abs(top.barWidth! - ((top.ordinal + 1) / surahLineCount) * 100),
  ).toBeLessThan(1);

  await page.evaluate(() => window.scrollBy(0, 500));
  await page.waitForTimeout(500);
  const scrolled = await readLineProgress(page);
  expect(scrolled.ordinal).toBeGreaterThan(top.ordinal);
  expect(scrolled.barWidth!).toBeGreaterThan(top.barWidth!);

  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await page.waitForTimeout(500);
  const bottom = await readLineProgress(page);
  expect(bottom.barWidth).toBeCloseTo(100, 0);
});
