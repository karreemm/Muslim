import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

const pages = [
  { page: 1, url: "/ar/read-quran/surah/1?ayah=1", scrollTo: false },
  { page: 2, url: "/ar/read-quran/surah/2?ayah=1", scrollTo: false },
  { page: 177, url: "/ar/read-quran/surah/8?ayah=6", scrollTo: false },
  { page: 254, url: "/ar/read-quran/surah/13?ayah=37", scrollTo: false },
  { page: 604, url: "/ar/read-quran/juz/30", scrollTo: true },
];

async function readJustification(page: Page, pageNumber: number) {
  return page.evaluate((number) => {
    const slot = document.getElementById(`page-${number}`);
    if (!slot) return null;

    const content = slot.querySelector<HTMLElement>(".relative.z-10");
    if (!content) return null;

    const contentRect = content.getBoundingClientRect();
    const lines = [...slot.querySelectorAll<HTMLElement>("[data-quran-line]")];
    let everyWordHasVerseKey = true;
    let everyWordHasLogicalKey = true;
    const logicalKeys: string[] = [];
    const rows = lines.map((line) => {
      const rect = line.getBoundingClientRect();
      const childElements = [...line.children];
      for (const child of childElements) {
        const element = child as HTMLElement;
        if (!element.dataset.verseKey) everyWordHasVerseKey = false;
        if (!element.dataset.logicalWordKey) everyWordHasLogicalKey = false;
        else logicalKeys.push(element.dataset.logicalWordKey);
      }
      const children = childElements.map((child) =>
        child.getBoundingClientRect(),
      );
      const first = children[0];
      const last = children.at(-1);
      return {
        centered: line.dataset.lineCentered === "true",
        left: rect.left,
        right: rect.right,
        width: rect.width,
        contentWidth: first && last ? first.right - last.left : 0,
        firstRight: first?.right ?? null,
        lastLeft: last?.left ?? null,
        justify: getComputedStyle(line).justifyContent,
      };
    });

    const flush = rows.filter((row) => !row.centered);
    const centered = rows.filter((row) => row.centered);
    const spread = (values: number[]) =>
      values.length === 0 ? 0 : Math.max(...values) - Math.min(...values);

    return {
      containerWidth: contentRect.width,
      containerCenter: (contentRect.left + contentRect.right) / 2,
      flushCount: flush.length,
      centeredCount: centered.length,
      leftSpread: spread(flush.map((row) => row.left)),
      rightSpread: spread(flush.map((row) => row.right)),
      widthSpread: spread(flush.map((row) => row.width)),
      firstWordRightSpread: spread(
        flush
          .map((row) => row.firstRight)
          .filter((value): value is number => value !== null),
      ),
      lastWordLeftSpread: spread(
        flush
          .map((row) => row.lastLeft)
          .filter((value): value is number => value !== null),
      ),
      blockWidth: flush[0]?.width ?? null,
      blockCenter:
        flush.length > 0
          ? (flush[0].left + flush[0].right) / 2
          : (centered[0] ? (centered[0].left + centered[0].right) / 2 : null),
      everyFlushUsesSpaceBetween: flush.every(
        (row) => row.justify === "space-between",
      ),
      everyWordHasVerseKey,
      everyWordHasLogicalKey,
      logicalKeysUnique: new Set(logicalKeys).size === logicalKeys.length,
      everyCenteredUsesCenter: centered.every(
        (row) => row.justify === "center",
      ),
      centeredNotStretched: centered.every(
        (row) => row.contentWidth <= row.width + 0.5,
      ),
    };
  }, pageNumber);
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
}

async function scrollToPage(page: Page, pageNumber: number) {
  await expect
    .poll(
      async () => {
        const result = await page.evaluate((number) => {
          const slot = document.getElementById(`page-${number}`);
          if (!slot) return { found: false, mounted: false, visible: false };
          slot.scrollIntoView({ block: "start", behavior: "auto" });
          const content = slot.querySelector(".relative.z-10");
          const rect = slot.getBoundingClientRect();
          return {
            found: true,
            mounted: !!content,
            visible: rect.top < innerHeight && rect.bottom > 0,
          };
        }, pageNumber);
        return result.found && result.mounted && result.visible;
      },
      { timeout: 120_000, intervals: [500] },
    )
    .toBe(true);
}

async function waitForSettledBlock(page: Page, pageNumber: number) {
  // After a viewport change the container resizes immediately while the
  // fitted font size and the max-content track settle a frame or two later.
  // Require several consecutive healthy samples so a transitional width is
  // never asserted.
  let passes = 0;

  await expect
    .poll(
      async () => {
        const state = await readJustification(page, pageNumber);
        if (!state) {
          await page.evaluate(
            (number) =>
              document
                .getElementById(`page-${number}`)
                ?.scrollIntoView({ block: "start", behavior: "auto" }),
            pageNumber,
          );
          passes = 0;
          return 0;
        }

        const widthOk =
          state.blockWidth === null ||
          state.blockWidth <= state.containerWidth + 0.5;
        const centerOk =
          state.blockCenter === null ||
          Math.abs(state.blockCenter - state.containerCenter) <= 1;
        const spreadsOk =
          state.leftSpread <= 1 &&
          state.rightSpread <= 1 &&
          state.widthSpread <= 1;
        const centeredOk =
          state.everyCenteredUsesCenter && state.centeredNotStretched;

        passes =
          widthOk &&
          centerOk &&
          spreadsOk &&
          centeredOk &&
          state.everyWordHasVerseKey &&
          state.everyWordHasLogicalKey &&
          state.logicalKeysUnique
            ? passes + 1
            : 0;
        return passes;
      },
      { timeout: 20_000, intervals: [200] },
    )
    .toBeGreaterThanOrEqual(3);

  return readJustification(page, pageNumber);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("userProfile:v1", JSON.stringify({ nameEn: "", nameAr: "", prompted: true }));
  });
});

test("justifies mushaf lines to one shared block width", async ({ page }) => {
  test.setTimeout(240_000);

  for (const item of pages) {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(item.url, { waitUntil: "domcontentloaded" });
      if (item.scrollTo) {
        await page.waitForSelector(`#page-${item.page}`, { timeout: 120_000 });
        await scrollToPage(page, item.page);
      }
      await page.waitForSelector(`#page-${item.page} .relative.z-10`, {
        timeout: 120_000,
      });
      await settle(page);

      const state = await waitForSettledBlock(page, item.page);
      expect(state, `page ${item.page}`).not.toBeNull();
      expect(state!.flushCount + state!.centeredCount).toBeGreaterThan(0);
      expect(state!.everyWordHasVerseKey).toBe(true);
      expect(state!.everyWordHasLogicalKey).toBe(true);
      expect(state!.logicalKeysUnique).toBe(true);
      expect(state!.everyCenteredUsesCenter).toBe(true);
      expect(state!.centeredNotStretched).toBe(true);

      if (item.page === 177) {
        // 8:6 (بَعْدَ مَا) is stored as two glyph entries sharing one
        // logical word key, so it must render as one element.
        const joinedPair = await page.evaluate(() => {
          const line = document.querySelector(
            '#page-177 [data-quran-line="11"]',
          );
          if (!line) return null;
          const elements = [...line.children].filter(
            (child) =>
              (child as HTMLElement).dataset.logicalWordKey === "8:6:4",
          );
          return {
            count: elements.length,
            text: elements[0]?.textContent ?? null,
          };
        });
        expect(joinedPair).toEqual({ count: 1, text: "\uFC8C\uFC8D" });
      }

      if (state!.flushCount > 0) {
        expect(state!.everyFlushUsesSpaceBetween).toBe(true);
        expect(state!.leftSpread).toBeLessThanOrEqual(1);
        expect(state!.rightSpread).toBeLessThanOrEqual(1);
        expect(state!.widthSpread).toBeLessThanOrEqual(1);
        expect(state!.firstWordRightSpread).toBeLessThanOrEqual(1);
        expect(state!.lastWordLeftSpread).toBeLessThanOrEqual(1);
        expect(
          Math.abs(state!.blockCenter! - state!.containerCenter),
        ).toBeLessThanOrEqual(1);
        expect(state!.blockWidth!).toBeGreaterThanOrEqual(
          state!.containerWidth * 0.95,
        );
        expect(state!.blockWidth!).toBeLessThanOrEqual(
          state!.containerWidth + 0.5,
        );
      }
    }
  }
});
