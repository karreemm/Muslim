import booksData from "@/data/tafsir/books.json";
import type { Locale } from "@/lib/i18n";

export interface TafsirBook {
  id: number;
  slug: string;
  language: Locale;
  nameAr: string;
  nameEn: string;
  authorAr: string;
  authorEn: string;
  bookNameAr: string;
  bookNameEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export const tafsirBooks = booksData as TafsirBook[];

export function getTafsirBooksByLanguage(language: Locale): TafsirBook[] {
  return tafsirBooks.filter((book) => book.language === language);
}

export function getTafsirBookBySlug(slug: string): TafsirBook | undefined {
  return tafsirBooks.find((book) => book.slug === slug);
}

export function getTafsirBookById(id: number): TafsirBook | undefined {
  return tafsirBooks.find((book) => book.id === id);
}

export function tafsirBookName(book: TafsirBook, locale: Locale): string {
  return locale === "ar" ? book.nameAr : book.nameEn;
}

export function tafsirBookAuthor(book: TafsirBook, locale: Locale): string {
  return locale === "ar" ? book.authorAr : book.authorEn;
}

export function tafsirBookFullName(book: TafsirBook, locale: Locale): string {
  return locale === "ar" ? book.bookNameAr : book.bookNameEn;
}

export function tafsirBookDescription(book: TafsirBook, locale: Locale): string {
  return locale === "ar" ? book.descriptionAr : book.descriptionEn;
}
