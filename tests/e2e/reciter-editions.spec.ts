import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

test("switching rewaya opens the matching edition of the same reciter", async ({
  page,
}) => {
  await page.goto("/en/listen-quran/reciter/mp3quran.39.39");

  await page.getByRole("button", { name: "Hafs 'an 'Asim", exact: true }).click();
  await page.getByRole("button", { name: "Qalun 'an Nafi'", exact: true }).click();

  await expect(page).toHaveURL(/\/en\/listen-quran\/reciter\/mp3quran\.39\.323$/);
  await expect(
    page.getByRole("button", { name: "Qalun 'an Nafi'", exact: true }),
  ).toBeVisible();
});

test("switching style opens the matching edition of the same reciter", async ({
  page,
}) => {
  await page.goto("/en/listen-quran/reciter/mp3quran.39.39");

  await page.getByRole("button", { name: "Murattal", exact: true }).click();
  await page.getByRole("button", { name: "Mujawwad", exact: true }).click();

  await expect(page).toHaveURL(/\/en\/listen-quran\/reciter\/mp3quran\.39\.325$/);
  await expect(
    page.getByRole("button", { name: "Mujawwad", exact: true }),
  ).toBeVisible();
});
