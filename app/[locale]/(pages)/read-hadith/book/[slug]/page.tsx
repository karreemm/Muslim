import { Suspense } from "react";
import { hadithBooks } from "@/constants/hadithData";
import BookClient from "./BookClient";

export const revalidate = 86400;

export function generateStaticParams() {
  return hadithBooks.map((book) => ({ slug: book.slug }));
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <BookClient />
    </Suspense>
  );
}
