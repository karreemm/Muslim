import { describe, expect, it } from "vitest";

import {
  getTafsirBookBySlug,
  getTafsirBooksByLanguage,
  tafsirBookName,
  tafsirBooks,
} from "@/lib/tafsir/books";

describe("tafsir book registry", () => {
  it("only exposes Arabic and English books", () => {
    expect(tafsirBooks.length).toBeGreaterThan(0);
    expect(tafsirBooks.every((book) => book.language === "ar" || book.language === "en")).toBe(
      true,
    );
    expect(getTafsirBooksByLanguage("ar").every((book) => book.language === "ar")).toBe(
      true,
    );
    expect(getTafsirBooksByLanguage("en").every((book) => book.language === "en")).toBe(
      true,
    );
  });

  it("has unique slugs and ids", () => {
    expect(new Set(tafsirBooks.map((book) => book.slug)).size).toBe(
      tafsirBooks.length,
    );
    expect(new Set(tafsirBooks.map((book) => book.id)).size).toBe(
      tafsirBooks.length,
    );
  });

  it("resolves books and localized names", () => {
    const book = getTafsirBookBySlug("tafsir-ibn-kathir");
    expect(book).toBeDefined();
    expect(tafsirBookName(book!, "ar")).toBe(book!.nameAr);
    expect(tafsirBookName(book!, "en")).toBe(book!.nameEn);
  });
});

