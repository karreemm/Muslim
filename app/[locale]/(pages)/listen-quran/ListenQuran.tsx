"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/i18n/LocalizedLink";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import Pagination from "@/components/general/Pagination";
import SearchNavbar from "@/components/search/SearchNavbar";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { localizePath } from "@/lib/i18n";
import {
  DEFAULT_EDITION_ID,
  DEFAULT_REWAYA_ID,
  DEFAULT_STYLE_KEY,
  editionReciterName,
  editionSearchText,
  type Mp3QuranEdition,
} from "@/lib/services/listenQuran/mp3quran";
import { matchesSearchTokens } from "@/utils/helpers";
import { compareReciterNames } from "@/lib/reciters/registry";
import { useMp3QuranCatalog } from "@/lib/services/listenQuran/useMp3QuranCatalog";
import { useStarredEditions } from "@/hooks/listenQuran/useStarredEditions";
import { IconHeadphones, IconMicrophone, IconStarFilled } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

const PAGE_SIZE = 24;

function localizedName(edition: Mp3QuranEdition, language: string) {
  return editionReciterName(edition, language);
}

export default function ListenQuranPage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const isArabic = language === "ar";

  const { catalog, loading, error } = useMp3QuranCatalog();
  const { starredIds, toggleStar } = useStarredEditions();
  const [rewayaId, setRewayaId] = useState<number>(DEFAULT_REWAYA_ID);
  const [styleKey, setStyleKey] = useState<string>(DEFAULT_STYLE_KEY);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const surah = Number.parseInt(
      new URLSearchParams(window.location.search).get("surah") ?? "",
      10,
    );
    if (Number.isInteger(surah) && surah >= 1 && surah <= 114) {
      router.replace(
        localizePath(language, `/listen-quran/reciter/${DEFAULT_EDITION_ID}/${surah}`),
      );
    }
  }, [language, router]);

  useEffect(() => {
    setPage(1);
  }, [rewayaId, styleKey, query]);

  const filtered = useMemo(() => {
    if (!catalog) return [];
    const needle = query.trim().toLowerCase();
    return catalog.editions
      .filter((edition) => edition.rewayaId === rewayaId && edition.styleKey === styleKey)
      .filter((edition) => {
        if (!needle) return true;
        return matchesSearchTokens(editionSearchText(edition), query);
      })
      .sort(
        (a, b) =>
          compareReciterNames(
            localizedName(a, language),
            localizedName(b, language),
            language,
          ) || a.id.localeCompare(b.id),
      );
  }, [catalog, language, query, rewayaId, styleKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const rewayaOptions = catalog?.rewayat ?? [];
  const styleOptions = catalog?.styles ?? [];

  const starred = useMemo(() => {
    if (!catalog) return [];
    const byId = new Map(catalog.editions.map((edition) => [edition.id, edition]));
    return starredIds
      .map((id) => byId.get(id))
      .filter((edition): edition is Mp3QuranEdition => Boolean(edition))
      .sort(
        (a, b) =>
          compareReciterNames(
            editionReciterName(a, language),
            editionReciterName(b, language),
            language,
          ) || a.id.localeCompare(b.id),
      );
  }, [catalog, starredIds, language]);

  const selectedRewaya = rewayaOptions.find((rewaya) => rewaya.id === rewayaId);
  const selectedStyle = styleOptions.find((style) => style.key === styleKey);

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: t("listenQuran.player.searchReciter"),
        }}
        filters={[
          {
            key: "rewaya",
            label: t("listenQuran.catalog.rewaya"),
            selectedLabel: selectedRewaya
              ? isArabic
                ? selectedRewaya.nameAr
                : selectedRewaya.nameEn
              : "",
            items: rewayaOptions.map((rewaya) => ({
              value: String(rewaya.id),
              label: isArabic ? rewaya.nameAr : rewaya.nameEn,
            })),
            onSelect: (value) => setRewayaId(Number(value)),
          },
          {
            key: "style",
            label: t("listenQuran.catalog.style"),
            selectedLabel: selectedStyle
              ? isArabic
                ? selectedStyle.nameAr
                : selectedStyle.nameEn
              : "",
            items: styleOptions.map((style) => ({
              value: style.key,
              label: isArabic ? style.nameAr : style.nameEn,
            })),
            onSelect: (value) => setStyleKey(value),
          },
        ]}
      />

      <PageShell>
        <div className="page-stack">
          <PageHeader
            title={t("listenQuran.title")}
            subtitle={t("listenQuran.subtitle")}
            quote={<RouteQuote quote={ROUTE_QUOTES.listen} />}
          />

          {starred.length > 0 ? (
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                <AppIcon icon={IconStarFilled} className="text-yellow-500" />
                {t("listenQuran.catalog.starred")}
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                  {starred.length}
                </span>
              </h2>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {starred.map((edition) => (
                  <StarredCard
                    key={edition.id}
                    edition={edition}
                    language={language}
                    t={t}
                    onToggleStar={() => toggleStar(edition.id)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className="section-stack">
            <p className="text-sm text-muted-foreground">
              {t("listenQuran.catalog.reciterCount", { count: filtered.length })}
            </p>

            {loading ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t("listenQuran.catalog.loading")}
              </p>
            ) : null}

            {error ? (
              <p className="py-10 text-center text-sm text-destructive">
                {t("listenQuran.catalog.error")}
              </p>
            ) : null}

            {!loading && !error && filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t("listenQuran.noMatchingResults")}
              </p>
            ) : null}

            {!loading && !error && visible.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {visible.map((edition) => (
                  <EditionCard
                    key={edition.id}
                    edition={edition}
                    language={language}
                    t={t}
                    isStarred={starredIds.includes(edition.id)}
                    onToggleStar={() => toggleStar(edition.id)}
                  />
                ))}
              </div>
            ) : null}

            {totalPages > 1 ? (
              <Pagination
                totalPages={totalPages}
                currentPage={safePage}
                onPageChange={handlePageChange}
              />
            ) : null}
          </section>
        </div>
      </PageShell>
    </>
  );
}

function StarButton({
  isStarred,
  onToggle,
  label,
}: {
  isStarred: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={isStarred}
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      className={`absolute end-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-300 ${
        isStarred
          ? "bg-yellow-500/10 text-yellow-500"
          : "text-muted-foreground/30 hover:bg-yellow-500/10 hover:text-yellow-500"
      }`}
    >
      <AppIcon icon={IconStarFilled} className="text-sm" />
    </button>
  );
}

function EditionCard({
  edition,
  language,
  t,
  isStarred,
  onToggleStar,
}: {
  edition: Mp3QuranEdition;
  language: string;
  t: ReturnType<typeof useTranslation>["t"];
  isStarred: boolean;
  onToggleStar: () => void;
}) {
  const isArabic = language === "ar";
  const rewaya = isArabic ? edition.rewayaAr : edition.rewayaEn;
  const style = isArabic ? edition.styleAr : edition.styleEn;
  const complete = edition.surahTotal >= 114;

  return (
    <div className="group relative surface-card transition-all duration-500 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/10">
      <StarButton
        isStarred={isStarred}
        onToggle={onToggleStar}
        label={
          isStarred ? t("listenQuran.catalog.unstar") : t("listenQuran.catalog.star")
        }
      />

      <Link
        href={`/listen-quran/reciter/${edition.id}`}
        className="relative z-10 flex items-center gap-4 p-5 pe-14"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary/50 text-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
          <AppIcon icon={IconMicrophone} className="text-xl" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="type-subsection break-words leading-tight transition-colors group-hover:text-primary">
            {editionReciterName(edition, language)}
          </h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {rewaya} <span className="font-semibold">({style})</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {complete
              ? t("listenQuran.catalog.completeMushaf")
              : t("listenQuran.catalog.surahCountShort", {
                  count: edition.surahTotal,
                })}
          </p>
        </div>
      </Link>
    </div>
  );
}

function StarredCard({
  edition,
  language,
  t,
  onToggleStar,
}: {
  edition: Mp3QuranEdition;
  language: string;
  t: ReturnType<typeof useTranslation>["t"];
  onToggleStar: () => void;
}) {
  const isArabic = language === "ar";
  const rewaya = isArabic ? edition.rewayaAr : edition.rewayaEn;
  const style = isArabic ? edition.styleAr : edition.styleEn;

  return (
    <div className="group relative surface-card border-primary/20 transition-all duration-500 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10">
      <StarButton
        isStarred
        onToggle={onToggleStar}
        label={t("listenQuran.catalog.unstar")}
      />

      <Link
        href={`/listen-quran/reciter/${edition.id}`}
        className="relative z-10 flex items-center gap-3 p-4 pe-14"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-105">
          <AppIcon icon={IconMicrophone} className="text-lg" />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-semibold leading-tight text-foreground group-hover:text-primary">
            {editionReciterName(edition, language)}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {rewaya} <span className="font-semibold">({style})</span>
          </p>
        </div>
      </Link>
    </div>
  );
}
