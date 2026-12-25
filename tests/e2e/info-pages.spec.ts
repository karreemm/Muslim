import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

import { SITE_URL } from "@/lib/site";

const locales = ["en", "ar"] as const;
const infoRoutes = (
  [
    { path: "about", key: "about" },
    { path: "privacy", key: "privacy" },
    { path: "sources", key: "sources" },
  ] as const
).map((item) => item);

function readJson(file: string) {
  return JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "locales", file), "utf8"),
  ) as Record<string, unknown>;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "userProfile:v1",
      JSON.stringify({ nameEn: "", nameAr: "", prompted: true }),
    );
  });
});

for (const locale of locales) {
  for (const route of infoRoutes) {
    test(`/${locale}/${route.path} has metadata, breadcrumb data, and footer links`, async ({
      page,
    }) => {
      const seo = readJson(`${locale}/seo.json`) as {
        site: { name: string };
        [key: string]: { title: string; description: string } | { name: string };
      };
      const content = readJson(`${locale}/${route.key}.json`) as {
        title: string;
      };
      const siteName = (seo.site as { name: string }).name;
      const pageSeo = seo[route.key] as {
        title: string;
        description: string;
      };
      const canonical = `${SITE_URL}/${locale}/${route.path}`;

      const response = await page.goto(`/${locale}/${route.path}`, {
        waitUntil: "domcontentloaded",
      });
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveText(content.title);
      await expect(page).toHaveTitle(`${pageSeo.title} | ${siteName}`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute(
        "content",
        pageSeo.description,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        canonical,
      );
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );

      const alternates = await page
        .locator('link[rel="alternate"][hreflang]')
        .evaluateAll((links) =>
          Object.fromEntries(
            links.map((link) => [
              link.getAttribute("hreflang"),
              link.getAttribute("href"),
            ]),
          ),
        );
      expect(alternates).toEqual({
        ar: `${SITE_URL}/ar/${route.path}`,
        en: `${SITE_URL}/en/${route.path}`,
        "x-default": `${SITE_URL}/ar/${route.path}`,
      });

      const jsonLd = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents();
      expect(jsonLd.join("\n")).toContain('"BreadcrumbList"');
      expect(jsonLd.join("\n")).toContain('"WebSite"');
      expect(jsonLd.join("\n")).toContain('"Organization"');

      const footer = page.locator("footer");
      await expect(footer).toBeVisible();
      for (const target of ["about", "privacy", "sources"]) {
        await expect(footer.locator(`a[href="/${locale}/${target}"]`)).toHaveCount(1);
      }
      await expect(footer.locator('a[href="mailto:contact@muslim-app.com"]')).toHaveCount(
        1,
      );
    });
  }
}

test("privacy page explains data handling in plain language", async ({ page }) => {
  await page.goto("/en/privacy", { waitUntil: "domcontentloaded" });
  const text = await page.locator("main").innerText();
  for (const phrase of ["Browser storage", "Location", "Memorial pages"]) {
    expect(text).toContain(phrase);
  }
  for (const removed of [
    "TODO",
    "Third-party services",
    "Vercel Web Analytics",
    "BigDataCloud",
    "Supabase",
    "localStorage",
    "sessionStorage",
    "sadaqa_delete_tokens",
    "lib/storage.ts",
    "sadaqa_garya_records",
    "IP addresses",
    "Your choices and contact",
  ]) {
    expect(text).not.toContain(removed);
  }
});

test("sources page credits repository sources and licences", async ({ page }) => {
  await page.goto("/en/sources", { waitUntil: "domcontentloaded" });
  const text = await page.locator("main").innerText();
  for (const phrase of [
    "MIT License",
    "Quran Foundation",
    "EveryAyah",
    "mp3Quran",
    "Hadith API",
    "Tilawa",
  ]) {
    expect(text).toContain(phrase);
  }
  expect(text).not.toContain("TODO");
});

test("about page contains developer and contact details", async ({ page }) => {
  await page.goto("/en/about", { waitUntil: "domcontentloaded" });
  const text = await page.locator("main").innerText();
  for (const phrase of [
    "Kareem Abdel Nabi",
    "contact@muslim-app.com",
    "github.com/karreemm/Muslim",
  ]) {
    expect(text).toContain(phrase);
  }
  expect(text).not.toContain("TODO");
  const nameLink = page.locator('main a[href="https://kareem-abdelnabi.vercel.app/"]');
  await expect(nameLink).toHaveCount(1);
  await expect(nameLink).toHaveText("Kareem Abdel Nabi");
  await expect(page.locator('main a[href="https://github.com/karreemm"]')).toHaveCount(1);
  await expect(
    page.locator('main a[href="https://www.linkedin.com/in/k-abdelnabii"]'),
  ).toHaveCount(1);
  await expect(
    page.locator('main a[href="https://github.com/karreemm/Muslim"]'),
  ).toHaveCount(1);
  await expect(page.locator('main a[href="mailto:contact@muslim-app.com"]')).toHaveCount(
    1,
  );
  await expect(page.locator('main a[href="/en/privacy"]')).toHaveCount(0);
  await expect(page.locator('main a[href="/en/sources"]')).toHaveCount(0);
});

test("Arabic about page links the developer name with a larger underline offset", async ({
  page,
}) => {
  await page.goto("/ar/about", { waitUntil: "domcontentloaded" });
  const nameLink = page.locator('main a[href="https://kareem-abdelnabi.vercel.app/"]');
  await expect(nameLink).toHaveCount(1);
  await expect(nameLink).toHaveText("كريم عبدالنبي");
  await expect(page.locator('main a[href="mailto:contact@muslim-app.com"]')).toHaveCount(
    1,
  );
  const underlineOffset = await nameLink.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).textUnderlineOffset),
  );
  expect(underlineOffset).toBeGreaterThan(4);
});

test("sitemap includes all info pages in both locales", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBeTruthy();
  const xml = await response.text();
  for (const locale of locales) {
    for (const route of infoRoutes) {
      expect(xml).toContain(`${SITE_URL}/${locale}/${route.path}`);
    }
  }
});

test("mobile More page repeats footer info links", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addCookies([
    {
      name: "bottom_nav",
      value: "1",
      url: process.env.E2E_BASE_URL || "http://localhost:3000",
    },
  ]);
  const page = await context.newPage();
  await page.goto("/en/more", { waitUntil: "domcontentloaded" });
  for (const target of ["about", "privacy", "sources", "contact"]) {
    if (target === "contact") {
      await expect(page.locator('a[href="mailto:contact@muslim-app.com"]')).toHaveCount(
        1,
      );
    } else {
      await expect(page.locator(`a[href="/en/${target}"]`)).toHaveCount(1);
    }
  }
  await context.close();
});
