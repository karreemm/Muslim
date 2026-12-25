"use client";

import { useState } from "react";
import Link from "@/components/i18n/LocalizedLink";
import SearchNavbar from "@/components/search/SearchNavbar";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  getTafsirBooksByLanguage,
  tafsirBookAuthor,
  tafsirBookDescription,
  tafsirBookFullName,
  tafsirBookName,
} from "@/lib/tafsir/books";
import { AppIcon } from "@/components/icons/AppIcon";
import { TafseerIcon } from "@/components/icons/TafseerIcon";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { matchesSearchTokens } from "@/utils/helpers";

export default function ReadTafsir() {
  const { language } = useLanguage() as { language: "ar" | "en" };
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const books = getTafsirBooksByLanguage(language);
  const filteredBooks = books.filter((book) =>
    matchesSearchTokens(
      `${tafsirBookName(book, language)} ${tafsirBookFullName(book, language)} ${tafsirBookAuthor(book, language)}`,
      searchQuery,
    ),
  );

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: t("tafsir.books.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell
        decorations={
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        }
      >
        <PageHeader title={t("tafsir.title")} subtitle={t("tafsir.subtitle")} />

        {searchQuery ? (
          <p className="mb-6 text-center text-sm text-muted-foreground">
            {t("tafsir.books.booksFound", { count: filteredBooks.length })}
          </p>
        ) : null}

        {filteredBooks.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <p className="text-lg">
              {searchQuery ? t("common.noResults") : t("tafsir.books.noBooks")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredBooks.map((book) => {
              const name = tafsirBookName(book, language);
              const author = tafsirBookAuthor(book, language);
              const description = tafsirBookDescription(book, language);

              return (
                <Link
                  key={book.id}
                  prefetch={false}
                  href={`/read-tafsir/book/${book.slug}`}
                  className="group relative overflow-hidden surface-card p-6 transition-all duration-500 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10 backdrop-blur-sm"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                  <div className="relative z-10 flex h-full flex-col gap-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <TafseerIcon size={20} />
                      </span>
                      <div className="min-w-0">
                        <h2 className="type-card transition-colors group-hover:text-primary">
                          {name}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">{author}</p>
                      </div>
                    </div>

                    <p className="line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PageShell>
    </>
  );
}
