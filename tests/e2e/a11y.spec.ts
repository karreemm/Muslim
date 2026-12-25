import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  "/en",
  "/ar",
  "/en/read-quran",
  "/ar/read-quran",
  "/en/read-quran/surah/1",
  "/en/read-hadith",
  "/en/azkar",
  "/en/prayer-times",
  "/en/qibla",
  "/en/tasbeeh",
  "/en/search-ayah",
  "/en/generate-ayah-image",
  "/en/sadaqa-garya",
  "/en/saved-ayahs",
  "/en/favourites",
  "/en/sadaqat",
  "/en/more",
  "/ar/more",
  "/en/this-page-does-not-exist",
];

for (const route of routes) {
  test(`${route} has no critical or serious accessibility violations`, async ({
    page,
  }) => {
    if (route.includes("sadaqa")) {
      await page.route("**/api/sadaqa-garya", (request) =>
        request.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ deceased: [], ownedSlugs: [] }),
        }),
      );
    }

    if (route.includes("/more")) {
      await page.context().addCookies([
        {
          name: "bottom_nav",
          value: "1",
          url: process.env.E2E_BASE_URL || "http://localhost:3000",
        },
      ]);
    }

    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
    await page.addStyleTag({
      content: "*,*::before,*::after{animation:none!important;transition:none!important}",
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1_000);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();

    const blocking = results.violations.filter(
      (violation) => violation.impact === "critical" || violation.impact === "serious",
    );

    expect(
      blocking,
      blocking
        .map(
          (violation) =>
            `${violation.impact}: ${violation.id} — ${violation.description}`,
        )
        .join("\n"),
    ).toEqual([]);
  });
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

test("language controls can be used with the keyboard", async ({ page }) => {
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);

  const trigger = page.getByRole("button", { name: /settings/i });
  await expect(trigger).toBeEnabled();
  await trigger.focus();
  await page.keyboard.press("Enter");

  const preferencesTab = page.getByRole("tab", { name: /preferences/i });
  await expect(preferencesTab).toBeVisible();
  await preferencesTab.focus();
  await page.keyboard.press("Enter");

  const arabic = page.getByRole("radio", { name: /arabic/i });
  await expect(arabic).toBeVisible();
  await arabic.focus();
  await page.keyboard.press("Space");

  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});
