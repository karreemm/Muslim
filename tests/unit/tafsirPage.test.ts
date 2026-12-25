// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/services/readQuran/tafsirServer", () => ({
  getTafsirFirstPage: vi.fn(async () => {
    throw new Error("Tafsir source unavailable");
  }),
}));

import Page from "@/app/[locale]/(pages)/read-tafsir/book/[slug]/surah/[surahNumber]/page";

describe("tafsir surah page", () => {
  it("propagates a tafsir source failure so ISR does not cache an empty page", async () => {
    await expect(
      Page({
        params: Promise.resolve({
          locale: "ar",
          slug: "tafsir-al-muyassar",
          surahNumber: "1",
        }),
      }),
    ).rejects.toThrow("Tafsir source unavailable");
  });
});
