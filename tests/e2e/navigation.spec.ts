import { expect, test, type Page } from "@playwright/test";

const searchResponse = {
  count: 1,
  totalPages: 1,
  matches: [
    {
      number: 1,
      text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
      highlightKeyword: "الله",
      edition: {
        identifier: "quran-simple",
        language: "ar",
        name: "Simple",
        englishName: "Simple",
        format: "text",
        type: "quran",
      },
      surah: {
        number: 1,
        name: "الفاتحة",
        englishName: "Al-Faatiha",
        englishNameTranslation: "The Opening",
        revelationType: "Meccan",
        numberOfAyahs: 7,
      },
      numberInSurah: 1,
      juz: 1,
      manzil: 1,
      page: 1,
      ruku: 1,
      hizbQuarter: 1,
      sajda: false,
    },
  ],
};

async function openMore(page: Page) {
  await page.goto("/en", { waitUntil: "domcontentloaded" });
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies();
      return cookies.find((cookie) => cookie.name === "bottom_nav")?.value;
    })
    .toBe("1");

  await page
    .getByRole("navigation", { name: "Bottom bar" })
    .getByRole("link", { name: "More", exact: true })
    .click();
  await expect(page).toHaveURL(/\/en\/more$/);
}

async function mockSearch(page: Page) {
  await page.route("**/api/search-quran*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(searchResponse),
    }),
  );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test.describe("mobile bottom navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("shows the default destinations and marks the active one", async ({ page }) => {
    await page.goto("/en", { waitUntil: "domcontentloaded" });

    const bar = page.getByRole("navigation", { name: "Bottom bar" });
    await expect(bar.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const label of ["Read", "Listen", "Prayer", "More"]) {
      await expect(bar.getByRole("link", { name: label, exact: true })).toBeVisible();
    }

    await page.goto("/en/qibla", { waitUntil: "domcontentloaded" });
    await expect(
      page
        .getByRole("navigation", { name: "Bottom bar" })
        .getByRole("link", { name: "More", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("More lists destinations outside the bar and searches in one submit", async ({
    page,
  }) => {
    await mockSearch(page);
    await openMore(page);

    const grid = page.locator("main");
    await expect(grid.getByRole("link", { name: "Azkar", exact: true })).toBeVisible();
    await expect(grid.getByRole("link", { name: "Qibla Direction" })).toBeVisible();
    await expect(
      grid.getByRole("link", { name: "Read", exact: true }),
    ).toHaveCount(0);

    const searchInput = page.getByRole("searchbox", { name: "Search" });
    const searchButton = page.getByRole("button", { name: "Search", exact: true });

    // Hydration can reset a controlled input filled too early.
    await expect(async () => {
      await searchInput.fill("الله");
      await expect(searchButton).toBeEnabled({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    await page.getByText("Exact Phrase", { exact: true }).click();
    await expect(
      page.getByRole("checkbox", { name: "Exact Phrase" }),
    ).toBeChecked();
    await searchButton.click();

    await expect(page).toHaveURL(/\/en\/search-ayah\?q=.*wholeWord=true/);
    await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue("الله");
    await expect(page.getByRole("checkbox", { name: "Exact Phrase" })).toBeChecked();
    await expect(page.getByText("Results: 1")).toBeVisible();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue("الله");
    await expect(page.getByRole("checkbox", { name: "Exact Phrase" })).toBeChecked();
    await expect(page.getByText("Results: 1")).toBeVisible();
  });

  test("edits the bar, enforces the limits, and persists across reload", async ({
    page,
  }) => {
    await openMore(page);

    await page.getByRole("button", { name: "Edit bottom bar" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await expect(dialog.getByText("4 of 4")).toHaveCount(0);

    await dialog.getByRole("button", { name: "Add Azkar" }).click();
    await expect(dialog.getByRole("status")).toContainText(
      "Remove an item to add another",
    );

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: "Edit bottom bar" }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toHaveCount(0);

    await page.getByRole("dialog").getByRole("button", { name: "Remove Read" }).click();
    await dialog.getByRole("button", { name: "Add Qibla Direction" }).click();
    await page.keyboard.press("Escape");

    const bar = page.getByRole("navigation", { name: "Bottom bar" });
    await expect(bar.getByRole("link", { name: "Qibla Direction" })).toBeVisible();
    await expect(bar.getByRole("link", { name: "Read", exact: true })).toHaveCount(0);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page
        .getByRole("navigation", { name: "Bottom bar" })
        .getByRole("link", { name: "Qibla Direction" }),
    ).toBeVisible();
  });

  test("blocks removing below two items and restores the default", async ({ page }) => {
    await openMore(page);
    await page.getByRole("button", { name: "Edit bottom bar" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Remove Listen" }).click();
    await dialog.getByRole("button", { name: "Remove Prayer" }).click();
    await expect(dialog.getByRole("button", { name: "Remove Read" })).toBeVisible();

    await dialog.getByRole("button", { name: "Remove Read" }).click();
    await expect(dialog.getByRole("status")).toContainText(
      "The bar needs at least 2 items",
    );

    await dialog.getByRole("button", { name: "Restore default" }).click();
    await expect(dialog.getByRole("button", { name: "Remove Read" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Remove Listen" })).toBeVisible();
  });

  test("clicking the backdrop closes a sheet without activating the page", async ({
    page,
  }) => {
    await openMore(page);

    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    // Click an exposed part of the backdrop above the bottom sheet.
    await page.mouse.move(20, 120);
    await page.mouse.down();
    await page.waitForTimeout(100);
    await page.mouse.up();

    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\/en\/more$/);
  });

  test("falls back safely when stored bar data is malformed", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bottomNav:v1", "{not-json");
    });
    await page.goto("/en", { waitUntil: "domcontentloaded" });

    const bar = page.getByRole("navigation", { name: "Bottom bar" });
    for (const label of ["Home", "Read", "Listen", "Prayer", "More"]) {
      await expect(bar.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
  });
});

test.describe("install card", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("is visible in a browser tab", async ({ page }) => {
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByText(/Keep Muslim close to you/i).first(),
    ).toBeVisible();
  });

  test("is hidden when running as an installed app", async ({ page }) => {
    await page.addInitScript(() => {
      const originalMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = ((query: string) => {
        if (query === "(display-mode: standalone)") {
          return {
            matches: true,
            media: query,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return originalMatchMedia(query);
      }) as typeof window.matchMedia;
    });

    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Keep Muslim close to you/i)).toHaveCount(0);
  });
});

test.describe("sticky page bars", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the Quran index search bar stays fixed under the main navbar", async ({
    page,
  }) => {
    await page.goto("/en/read-quran", { waitUntil: "domcontentloaded" });

    const search = page.getByRole("searchbox").first();
    await expect(search).toBeVisible();
    const before = await search.boundingBox();
    expect(before).not.toBeNull();

    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(300);

    const after = await search.boundingBox();
    expect(after).not.toBeNull();
    // The main navbar hides on scroll down, so the sticky bar pins to the top
    // with the same 40px content offset.
    expect(after!.y).toBeGreaterThanOrEqual(0);
    expect(after!.y).toBeLessThanOrEqual(48);
    expect(after!.y).toBeLessThan(before!.y);
  });
});

test.describe("desktop navigation", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("menus highlight the active item and close with Escape", async ({ page }) => {
    await page.goto("/en/azkar", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);

    const readTrigger = page.getByRole("button", { name: "Read", exact: true });
    await readTrigger.focus();
    await page.keyboard.press("ArrowDown");

    await expect(readTrigger).toHaveAttribute("aria-expanded", "true");
    const azkarLink = page
      .locator("a[data-nav-menu-item]")
      .filter({ hasText: /^Azkar/ });
    await expect(azkarLink).toHaveAttribute("aria-current", "page");

    await page.keyboard.press("Escape");
    await expect(readTrigger).toHaveAttribute("aria-expanded", "false");
    await expect(readTrigger).toBeFocused();
  });

  test("a dropdown closes after navigating from it", async ({ page }) => {
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);

    const readTrigger = page.getByRole("button", { name: "Read", exact: true });
    await readTrigger.click();
    await page
      .locator("a[data-nav-menu-item]")
      .filter({ hasText: /^Hadith$/ })
      .click();

    await expect(page).toHaveURL(/\/en\/read-hadith$/);
    await expect(readTrigger).toHaveAttribute("aria-expanded", "false");
  });

  test("language and saved shortcuts are available", async ({ page }) => {
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#app-loader")).toBeHidden({ timeout: 15_000 });

    await page.getByRole("button", { name: /settings/i }).click();
    await expect(page.getByRole("tab", { name: /profile/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("tab", { name: /language/i }).click();
    await expect(page.getByRole("radio", { name: "Arabic" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await page.getByRole("button", { name: "My saved" }).click();
    await expect(
      page.getByRole("menuitem", { name: "Saved Ayahs", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Favourites", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Your Sadaqat", exact: true }),
    ).toBeVisible();
  });

  test("blocks /more on desktop", async ({ page }) => {
    await page.goto("/en/more", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/en$/);
  });
});
