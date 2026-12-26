import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );

    const tracked = window as Window & { __geoRequests?: number };
    tracked.__geoRequests = 0;
    const geolocation = navigator.geolocation;
    if (geolocation) {
      const record = () => {
        tracked.__geoRequests = (tracked.__geoRequests ?? 0) + 1;
      };
      try {
        Object.defineProperty(geolocation, "getCurrentPosition", {
          configurable: true,
          value: record,
        });
        Object.defineProperty(geolocation, "watchPosition", {
          configurable: true,
          value: () => {
            record();
            return 1;
          },
        });
      } catch {
        // The spy is best-effort; popup and stored preference checks still run.
      }
    }
  });
});

const geoRequests = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as Window & { __geoRequests?: number }).__geoRequests ?? 0);

test("first visit to home shows a location prompt without a popup or geolocation request", async ({
  page,
}) => {
  await page.goto("/en", { waitUntil: "domcontentloaded" });

  const card = page.locator("[data-home-prayer-status]");
  await expect(card).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Set location", exact: true }),
  ).toBeVisible();
  await expect(card.getByText("Set your location")).toBeVisible();
  await page.waitForTimeout(600);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await geoRequests(page)).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem("prayerLocation:v1"))).toBeNull();
});

test("first visit to a surah page shows no location popup", async ({ page }) => {
  await page.goto("/en/read-quran/surah/1", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-quran-reader]")).toBeVisible({
    timeout: 30_000,
  });
  await page.waitForTimeout(600);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("[data-prayer-location-prompt]")).toHaveCount(0);
  expect(await geoRequests(page)).toBe(0);
});

test("returning visitors with a saved location see prayer times directly", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "prayerLocation:v1",
      JSON.stringify({
        mode: "governorate",
        governorate: { en: "Cairo", ar: "القاهرة" },
        savedAt: 1,
      }),
    );
  });
  await page.goto("/en", { waitUntil: "domcontentloaded" });

  const card = page.locator("[data-home-prayer-status]");
  await expect(card).toBeVisible();
  await expect(card.locator("[data-next-prayer-card]")).toBeVisible();
  await expect(card.locator('[data-prayer-key="Fajr"]')).toBeVisible();
  await expect(card.locator("[data-prayer-location-prompt]")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await geoRequests(page)).toBe(0);
});

test("desktop home prayer card shows the countdown opposite the prayer name without a location button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem(
      "prayerLocation:v1",
      JSON.stringify({
        mode: "governorate",
        governorate: { en: "Cairo", ar: "Cairo" },
        savedAt: 1,
      }),
    );
  });
  await page.goto("/en", { waitUntil: "domcontentloaded" });

  const card = page.locator("[data-home-prayer-status] [data-next-prayer-card]");
  await expect(card).toBeVisible();
  await expect(card.locator("button")).toHaveCount(0);
  await expect(card).not.toContainText("Cairo");
  const title = card.locator("h2");
  const timer = card.locator('p[dir="ltr"]');
  await expect(timer).toBeVisible();

  const titleBox = await title.boundingBox();
  const timerBox = await timer.boundingBox();
  expect(titleBox && timerBox).toBeTruthy();
  if (!titleBox || !timerBox) return;

  expect(timerBox.y).toBeLessThan(titleBox.y + titleBox.height);
  expect(timerBox.y + timerBox.height).toBeGreaterThan(titleBox.y);
  expect(timerBox.x).toBeGreaterThan(titleBox.x + titleBox.width);
});

test("setting a location from the home card updates the prayer times", async ({
  page,
}) => {
  await page.goto("/en", { waitUntil: "domcontentloaded" });

  const card = page.locator("[data-home-prayer-status]");
  const setLocation = card.getByRole("button", {
    name: "Set location",
    exact: true,
  });
  await expect(setLocation).toBeVisible();
  expect(await geoRequests(page)).toBe(0);

  await setLocation.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await geoRequests(page)).toBe(0);

  await dialog.getByRole("button", { name: "Cairo", exact: true }).click();
  await dialog.getByRole("option", { name: "Alexandria", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(card.locator("[data-next-prayer-card]")).toBeVisible();
  await expect(card.locator("[data-next-prayer-card] button")).toHaveCount(0);
  await expect(card.locator('[data-prayer-key="Fajr"]')).toBeVisible();
  const times = await card.locator("[data-prayer-key]").allInnerTexts();
  expect(times.join(" ")).toMatch(/\d{1,2}:\d{2}/);

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("prayerLocation:v1") ?? "null"),
  );
  expect(stored).toMatchObject({
    mode: "governorate",
    governorate: { en: "Alexandria" },
  });
});

test("prayer times asks for location in page content and only requests geolocation on click", async ({
  page,
}) => {
  await page.goto("/en/prayer-times", { waitUntil: "domcontentloaded" });

  const prompt = page.locator("[data-prayer-location-prompt]");
  await expect(prompt).toBeVisible();
  await expect(
    prompt.getByRole("button", { name: "Set location", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(600);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await geoRequests(page)).toBe(0);

  await prompt.getByRole("button", { name: "Set location", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await geoRequests(page)).toBe(0);

  await dialog.getByRole("button", { name: "Use my location" }).click();
  await expect.poll(() => geoRequests(page)).toBeGreaterThan(0);
});

test("qibla asks for location in page content and only requests geolocation on click", async ({
  page,
}) => {
  await page.goto("/en/qibla", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByText(
      "Set your location or choose a governorate to see the Qibla direction.",
    ),
  ).toBeVisible();
  const useMyLocation = page.getByRole("button", { name: "Use my location" });
  await expect(useMyLocation).toBeVisible();
  await page.waitForTimeout(600);

  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await geoRequests(page)).toBe(0);

  await useMyLocation.click();
  await expect.poll(() => geoRequests(page)).toBeGreaterThan(0);
});
