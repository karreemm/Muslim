import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import {
  getTafsirBookBySlug,
  tafsirBookAuthor,
  tafsirBookName,
  tafsirBooks,
} from "@/lib/tafsir/books";
import TafsirBookClient from "./TafsirBookClient";

export function generateStaticParams() {
  return tafsirBooks.map((book) => ({ slug: book.slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const book = getTafsirBookBySlug(slug);
  if (!book) notFound();

  return (
    <TafsirBookClient
      bookSlug={book.slug}
      bookName={tafsirBookName(book, locale)}
      bookAuthor={tafsirBookAuthor(book, locale)}
    />
  );
}
