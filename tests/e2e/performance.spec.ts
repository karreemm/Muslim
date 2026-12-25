import { expect, test } from "@playwright/test";

type PerfMetrics = {
  lcp: number;
  cls: number;
  transferBytes: number;
  scriptBytes: number;
  fontBytes: number;
  fontCount: number;
  imageBytes: number;
  requestCount: number;
};

type PerfBudget = {
  scriptBytes: number;
  fontBytes: number;
  requestCount: number;
};

declare global {
  interface Window {
    __perfBudget?: { lcp: number; cls: number };
  }
}

const DEFAULT_BUDGET: PerfBudget = {
  scriptBytes: 600_000,
  fontBytes: 300_000,
  requestCount: 60,
};

const pages: Array<{ path: string; budget?: Partial<PerfBudget> }> = [
  { path: "/en" },
  { path: "/ar" },
  { path: "/en/read-quran" },
  { path: "/en/tasbeeh" },
  {
    path: "/en/read-quran/surah/1",
    budget: { scriptBytes: 400_000, fontBytes: 240_000, requestCount: 45 },
  },
  {
    path: "/en/read-tafsir/book/tafsir-al-muyassar/surah/1",
    budget: { scriptBytes: 380_000, fontBytes: 170_000, requestCount: 38 },
  },
  {
    path: "/en/listen-quran/reciter/ar.alafasy",
    budget: { scriptBytes: 370_000, fontBytes: 190_000, requestCount: 37 },
  },
  {
    path: "/en/read-hadith/book/sahih-bukhari/chapter/1",
    budget: { scriptBytes: 380_000, fontBytes: 110_000, requestCount: 38 },
  },
];

for (const { path, budget: overrides } of pages) {
  const budget = { ...DEFAULT_BUDGET, ...overrides };

  test(`${path} stays within the first-visit performance budget`, async ({ page }) => {
    await page.addInitScript(() => {
      window.__perfBudget = { lcp: 0, cls: 0 };

      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) window.__perfBudget!.lcp = last.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value?: number;
            hadRecentInput?: boolean;
          };
          if (!shift.hadRecentInput && shift.value) {
            window.__perfBudget!.cls += shift.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2_500);

    const metrics = await page.evaluate((): PerfMetrics => {
      const resources = performance.getEntriesByType(
        "resource",
      ) as PerformanceResourceTiming[];
      const isFont = (url: string) => /\.(woff2?|ttf|otf)(\?|$)/i.test(url);
      const fonts = resources.filter((entry) => isFont(entry.name));

      return {
        lcp: window.__perfBudget?.lcp ?? 0,
        cls: window.__perfBudget?.cls ?? 0,
        transferBytes: resources.reduce(
          (sum, entry) => sum + (entry.transferSize || 0),
          0,
        ),
        scriptBytes: resources
          .filter(
            (entry) => entry.initiatorType === "script" || /\.js(\?|$)/i.test(entry.name),
          )
          .reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
        fontBytes: fonts.reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
        fontCount: fonts.length,
        imageBytes: resources
          .filter((entry) => entry.initiatorType === "img")
          .reduce((sum, entry) => sum + (entry.transferSize || 0), 0),
        requestCount: resources.length + 1,
      };
    });

    expect(metrics.lcp, `LCP ${metrics.lcp}ms on ${path}`).toBeLessThan(4_000);
    expect(metrics.cls, `CLS ${metrics.cls} on ${path}`).toBeLessThan(0.15);
    expect(
      metrics.transferBytes,
      `transfer ${metrics.transferBytes} bytes on ${path}`,
    ).toBeLessThan(4 * 1024 * 1024);
    expect(
      metrics.scriptBytes,
      `first-visit JS ${metrics.scriptBytes} bytes on ${path}`,
    ).toBeLessThanOrEqual(budget.scriptBytes);
    expect(
      metrics.fontBytes,
      `font ${metrics.fontBytes} bytes (${metrics.fontCount} files) on ${path}`,
    ).toBeLessThanOrEqual(budget.fontBytes);
    expect(
      metrics.requestCount,
      `first-visit requests ${metrics.requestCount} on ${path}`,
    ).toBeLessThanOrEqual(budget.requestCount);
  });
}
