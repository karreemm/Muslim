import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hadithBooks } from "@/constants/hadithData";
import BookClient from "./BookClient";

export const revalidate = 86400;

export function generateStaticParams() {
  return hadithBooks.map((book) => ({ slug: book.slug }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  if (!hadithBooks.some((book) => book.slug === slug)) notFound();

  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <BookClient />
    </Suspense>
  );
}
