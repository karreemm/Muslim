import fs from "node:fs";
import { expect, test } from "@playwright/test";

const AUDIO_HEADERS = {
  "content-type": "audio/mpeg",
  "access-control-allow-origin": "*",
};

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
  await context.route("https://cdn.mp3quran.net/**", (route) =>
    route.fulfill({
      status: 200,
      headers: AUDIO_HEADERS,
      body: Buffer.from("listen-audio"),
    }),
  );
  await context.route("https://www.everyayah.com/**", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({
      status: 200,
      headers: AUDIO_HEADERS,
      body: Buffer.from(`ayah:${file};`),
    });
  });
});

test("listen-mode download fetches the surah MP3 directly in the browser", async ({
  page,
}) => {
  await page.goto("/en/listen-quran/reciter/mp3quran.123.123/1");

  const downloadButton = page.getByRole("button", {
    name: "Download",
    exact: true,
  });
  await expect(downloadButton).toBeVisible({ timeout: 15_000 });

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadButton.click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/001\.mp3$/);
  const filePath = await download.path();
  expect(fs.readFileSync(filePath, "utf8")).toBe("listen-audio");
});

test("read-mode download joins per-ayah MP3s in order in the browser", async ({
  page,
}) => {
  await page.goto("/en/read-quran/surah/1");
  await page.getByRole("button", { name: "Listen to Surah" }).click();

  const downloadButton = page.getByRole("button", {
    name: "Download Surah",
    exact: true,
  });
  await expect(downloadButton).toBeVisible({ timeout: 15_000 });

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadButton.click(),
  ]);

  expect(download.suggestedFilename()).toBe("Surah-1.mp3");
  const filePath = await download.path();
  expect(fs.readFileSync(filePath, "utf8")).toBe(
    Array.from({ length: 7 }, (_, index) => {
      const file = `001${String(index + 1).padStart(3, "0")}.mp3`;
      return `ayah:${file};`;
    }).join(""),
  );
});
