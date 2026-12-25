import { expect, test, type Page } from "@playwright/test";

async function openLanguageSettings(page: Page) {
  await page.getByRole("button", { name: /settings/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("tab", { name: /preferences/i }).click();
}

const paths = [
  "",
  "/read-quran",
  "/read-quran/surah/1",
  "/read-quran/juz/1",
  "/read-hadith",
  "/read-hadith/book/sahih-bukhari",
  "/listen-quran",
  "/listen-quran/reciter/ar.alafasy",
  "/radios",
  "/azkar",
  "/azkar/category/morning_azkar",
  "/prayer-times",
  "/qibla",
  "/tasbeeh",
  "/search-ayah",
  "/generate-ayah-image",
  "/sadaqa-garya",
  "/saved-ayahs",
  "/favourites",
  "/sadaqat",
  "/about",
  "/privacy",
  "/sources",
  "/more",
];

const routes = ["ar", "en"].flatMap((locale) => paths.map((path) => `/${locale}${path}`));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

test("main routes do not log missing translation keys in either locale", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const missing: string[] = [];

  page.on("console", (message) => {
    if (
      message.type() === "warning" &&
      message.text().includes("Translation key not found")
    ) {
      missing.push(message.text());
    }
  });

  for (const route of routes) {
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
    await page.waitForTimeout(150);
  }

  expect(missing).toEqual([]);
});

test("switching language does not warn about rendering script tags", async ({ page }) => {
  const scriptWarnings: string[] = [];

  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.text().includes("Encountered a script tag")
    ) {
      scriptWarnings.push(message.text());
    }
  });

  await page.goto("/en/read-quran", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-loader")).toBeHidden({ timeout: 15_000 });

  await openLanguageSettings(page);
  await page.getByRole("radio", { name: /arabic/i }).click();

  await expect(page).toHaveURL(/\/ar\/read-quran$/);
  await page.waitForTimeout(500);

  expect(scriptWarnings).toEqual([]);
});

test("switching language keeps the current page", async ({ page }) => {
  await page.goto("/en/read-quran/surah/1", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#app-loader")).toBeHidden({ timeout: 15_000 });

  await openLanguageSettings(page);
  await page.getByRole("radio", { name: /arabic/i }).click();

  await expect(page).toHaveURL(/\/ar\/read-quran\/surah\/1$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("switching language preserves query parameters", async ({ page }) => {
  await page.goto("/en/read-quran/surah/1?ayah=7", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.locator("#app-loader")).toBeHidden({ timeout: 15_000 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);

  await openLanguageSettings(page);
  await page.getByRole("radio", { name: /arabic/i }).click();

  await expect(page).toHaveURL(/\/ar\/read-quran\/surah\/1\?ayah=7$/);
});
