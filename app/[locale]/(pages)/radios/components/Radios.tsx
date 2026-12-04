"use client";

import { useState, useMemo } from "react";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useRadioPlayer } from "@/hooks/radio";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import SearchNavbar from "@/components/search/SearchNavbar";
import {
  radioStations,
  radioCategories,
  RadioStation,
  RadioCategory,
} from "@/constants/radioStationsData";
import {
  formatReciterName,
  getReciterById,
  getReciterSearchText,
  compareReciterNames,
} from "@/lib/reciters/registry";
import { matchesSearchTokens } from "@/utils/helpers";
import { IconChevronDown, IconRadio, IconStarFilled } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

function resolveStationName(station: RadioStation, language: string) {
  const isArabic = language === "ar";
  if (station.reciterId) {
    const variant = isArabic ? station.variantAr : station.variantEn;
    return (
      formatReciterName(station.reciterId, language, variant) ??
      (isArabic ? station.nameAr : station.nameEn)
    );
  }
  return isArabic ? station.nameAr : station.nameEn;
}

export default function Radios() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    currentStation,
    isPlaying,
    isConnecting,
    playStation,
    toggleFavorite,
    favoriteStations,
  } = useRadioPlayer();

  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>(
    {},
  );

  const toggleCategoryCollapse = (cat: RadioCategory) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const favoriteUrls = useMemo(() => new Set(favoriteStations), [favoriteStations]);

  const filteredStations = useMemo(() => {
    if (!searchQuery.trim()) return radioStations;
    return radioStations.filter((station) =>
      matchesSearchTokens(
        [
          station.nameAr,
          station.nameEn,
          station.variantAr,
          station.variantEn,
          getReciterSearchText(
            station.reciterId ? getReciterById(station.reciterId) : undefined,
          ),
        ]
          .filter(Boolean)
          .join(" "),
        searchQuery,
      ),
    );
  }, [searchQuery]);

  const starredStations = useMemo(
    () =>
      radioStations
        .filter((station) => favoriteUrls.has(station.url))
        .sort(
          (a, b) =>
            compareReciterNames(
              resolveStationName(a, language),
              resolveStationName(b, language),
              language,
            ) || a.nameEn.localeCompare(b.nameEn),
        ),
    [favoriteUrls, language],
  );

  const groupedStations = useMemo(() => {
    const groups: Record<string, RadioStation[]> = {};
    for (const cat of radioCategories) {
      const catStations = filteredStations
        .filter((s) => s.category === cat)
        .sort(
          (a, b) =>
            compareReciterNames(
              resolveStationName(a, language),
              resolveStationName(b, language),
              language,
            ) || a.nameEn.localeCompare(b.nameEn),
        );
      if (catStations.length > 0) {
        groups[cat] = catStations;
      }
    }
    return groups;
  }, [filteredStations, language]);

  const getStationName = (station: RadioStation) => resolveStationName(station, language);

  const renderStation = (station: RadioStation) => {
    const active =
      currentStation?.url === station.url && currentStation?.nameEn === station.nameEn;
    return (
      <StationCard
        key={`${station.nameEn}::${station.url}`}
        station={station}
        name={getStationName(station)}
        active={active}
        isPlaying={isPlaying}
        isConnecting={isConnecting}
        isFavorite={favoriteUrls.has(station.url)}
        favoriteLabel={t("radio.actions.favorite")}
        unfavoriteLabel={t("radio.actions.removeFavorite")}
        onPlay={() => playStation(station)}
        onToggleFavorite={() => toggleFavorite(station)}
      />
    );
  };

  return (
    <>
      <SearchNavbar
        language={language}
        search={{
          value: searchQuery,
          onChange: setSearchQuery,
          placeholder: t("radio.searchPlaceholder"),
        }}
        filters={[]}
      />

      <PageShell className="pb-32">
        <PageHeader
          title={t("radio.title")}
          subtitle={t("radio.subtitle")}
          quote={<RouteQuote quote={ROUTE_QUOTES.radios} />}
        />

        {starredStations.length > 0 ? (
          <section className="mb-6 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">
              <AppIcon icon={IconStarFilled} className="text-yellow-500" />
              {t("radio.favorites")}
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                {starredStations.length}
              </span>
            </h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {starredStations.map(renderStation)}
            </div>
          </section>
        ) : null}

        {Object.keys(groupedStations).length === 0 ? (
          <div className="text-center py-16">
            <AppIcon
              icon={IconRadio}
              className="text-4xl text-muted-foreground/30 mb-4"
            />
            <p className="text-muted-foreground text-lg">{t("radio.noResults")}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {radioCategories.map((cat) => {
              const catStations = groupedStations[cat];
              if (!catStations) return null;

              const isCollapsed = collapsedCategories[cat] ?? false;

              return (
                <div key={cat}>
                  <button
                    onClick={() => toggleCategoryCollapse(cat)}
                    className="w-full flex items-center justify-between px-1 py-2 group cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-muted-foreground uppercase tracking-wider">
                        {t(`radio.categories.${cat}`)}
                      </h2>
                      <span className="text-sm text-muted-foreground/60 font-medium">
                        ({catStations.length})
                      </span>
                    </div>
                    <AppIcon
                      icon={IconChevronDown}
                      className={`text-base text-muted-foreground/50 transition-transform duration-200 ${
                        isCollapsed ? "" : "rotate-180"
                      }`}
                    />
                  </button>

                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 transition-all duration-300 ${
                      isCollapsed
                        ? "max-h-0 opacity-0 pointer-events-none"
                        : "opacity-100"
                    }`}
                  >
                    {catStations.map(renderStation)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PageShell>
    </>
  );
}

interface StationCardProps {
  station: RadioStation;
  name: string;
  active: boolean;
  isPlaying: boolean;
  isConnecting: boolean;
  isFavorite: boolean;
  favoriteLabel: string;
  unfavoriteLabel: string;
  onPlay: () => void;
  onToggleFavorite: () => void;
}

function StationCard({
  station,
  name,
  active,
  isPlaying,
  isConnecting,
  isFavorite,
  favoriteLabel,
  unfavoriteLabel,
  onPlay,
  onToggleFavorite,
}: StationCardProps) {
  return (
    <div
      onClick={onPlay}
      className={`group relative rounded-2xl border p-5 cursor-pointer backdrop-blur-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-primary/10
                  ${
                    active
                      ? "border-primary/50 bg-primary/5 shadow-lg shadow-primary/10"
                      : "border-border bg-card/70 hover:border-primary/30"
                  }`}
    >
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="relative z-10 flex items-center gap-4">
        <div
          className={`relative flex h-16 w-16 items-center justify-center rounded-xl shrink-0 transition-all duration-300 group-hover:scale-110 shadow-lg ${
            active
              ? "bg-gradient-to-br from-primary to-primary/70 text-primary-foreground"
              : "bg-secondary/50 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
          }`}
        >
          <AppIcon
            icon={station.icon}
            className={`text-2xl transition-opacity duration-200 ${
              active && (isPlaying || isConnecting) ? "opacity-0" : "opacity-100"
            }`}
          />

          {active && isPlaying && !isConnecting && (
            <span className="absolute inset-0 flex items-center justify-center gap-[3px]">
              {[0, 150, 300, 450].map((delay) => (
                <span
                  key={delay}
                  className="w-0.5 h-7 bg-primary-foreground rounded-full animate-[equalizer_1s_ease-in-out_infinite]"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </span>
          )}

          {active && isConnecting && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2
            className={`type-subsection transition-colors ${
              active ? "text-primary" : "text-foreground group-hover:text-primary"
            }`}
          >
            {name}
          </h2>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={isFavorite ? unfavoriteLabel : favoriteLabel}
          aria-pressed={isFavorite}
          className={`shrink-0 w-9 h-9 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300 z-20 ${
            isFavorite
              ? "text-yellow-500 bg-yellow-500/10"
              : "text-muted-foreground/30 hover:text-yellow-500 hover:bg-yellow-500/10"
          }`}
        >
          <AppIcon icon={IconStarFilled} className="text-xs md:text-sm" />
        </button>
      </div>
    </div>
  );
}
