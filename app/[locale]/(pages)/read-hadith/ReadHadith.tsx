import Link from "next/link";
import { hadithBooks } from "@/constants/hadithData";
import { getIndexedHadithChapters } from "@/lib/hadith/chapterIndex";
import { localizePath, translate, type Locale } from "@/lib/i18n";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { IconArrowRight, IconBook2 } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

export default function ReadHadithPage({ locale }: { locale: Locale }) {
  const isEnglish = locale === "en";

  return (
    <PageShell>
      <PageHeader
        title={translate(locale, "hadith.title")}
        subtitle={translate(locale, "hadith.subtitle")}
        quote={<RouteQuote quote={ROUTE_QUOTES.hadith} />}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {hadithBooks.map((book) => {
          const chapterCount = getIndexedHadithChapters(book.slug).length;
          const name = isEnglish ? book.name_en : book.name_ar;
          const description = isEnglish ? book.description_en : book.description_ar;

          return (
            <Link
              key={book.id}
              prefetch={false}
              href={localizePath(locale, `/read-hadith/book/${book.slug}`)}
              className="group relative overflow-hidden surface-card p-6
                  transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-primary/10
                  hover:border-primary/30 backdrop-blur-sm"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

              <div className="relative z-10 flex flex-col gap-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <AppIcon icon={IconBook2} className="text-lg" />
                  </span>
                  <h2 className="type-card transition-colors group-hover:text-primary">
                    {name}
                  </h2>
                </div>

                <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>

                <div className="flex items-center justify-between border-t border-border/30 pt-4">
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-bold text-primary transition-transform group-hover:scale-110">
                      {chapterCount}
                    </span>
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      {translate(locale, "hadith.book.chapterCount")}
                    </span>
                  </div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                    <AppIcon
                      icon={IconArrowRight}
                      className={`text-sm ${locale === "ar" ? "rotate-180" : ""}`}
                    />
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </PageShell>
  );
}
