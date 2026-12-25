import { expect, test } from "@playwright/test";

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

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("bottom bar opens More and the settings sheet closes with Escape", async ({
    page,
  }) => {
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);

    const bar = page.getByRole("navigation", { name: "Bottom bar" });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole("link", { name: "Home", exact: true })).toBeVisible();

    await expect
      .poll(async () => {
        const cookies = await page.context().cookies();
        return cookies.find((cookie) => cookie.name === "bottom_nav")?.value;
      })
      .toBe("1");

    await bar.getByRole("link", { name: "More" }).click();
    await expect(page).toHaveURL(/\/en\/more$/);

    await page.getByRole("button", { name: "Settings" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test("delete modal traps focus and restores it on close", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "sadaqaDeleteTokens",
      JSON.stringify({ example: "local-token" }),
    );
  });

  await page.route("**/api/sadaqa-garya", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        deceased: [
          {
            id: "example-id",
            slug: "example",
            nameEn: "Test Person",
            nameAr: "شخص تجريبي",
            messageEn: "A test memorial.",
            messageAr: "صفحة تجريبية.",
            createdAt: new Date().toISOString(),
          },
        ],
        ownedSlugs: ["example"],
      }),
    }),
  );

  await page.goto("/en/sadaqat", { waitUntil: "domcontentloaded" });

  const deleteButton = page.getByRole("button", { name: "Delete" }).first();
  await expect(deleteButton).toBeVisible();
  await deleteButton.click();

  const dialog = page.getByRole("dialog");
  const confirmButton = dialog.getByRole("button", { name: "Delete" });
  await expect(confirmButton).toBeVisible();

  const focusIsInDialog = await page.evaluate(() =>
    Boolean(document.activeElement?.closest('[role="dialog"]')),
  );
  expect(focusIsInDialog).toBe(true);

  await page.keyboard.press("Escape");

  await expect(confirmButton).toBeHidden();
  await expect(deleteButton).toBeFocused();
});
