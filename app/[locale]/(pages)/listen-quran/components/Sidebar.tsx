"use client";

import { useEffect, useRef, useState } from "react";

import { surahNames } from "../../../../../constants/quranData";
import { useLanguage } from "../../../../../context/general/LanguageContext";
import { toArabicNumber, matchesSearchTokens } from "../../../../../utils/helpers";
import { useTranslation } from "@/hooks/general/useTranslation";
import { IconSearch, IconX } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

interface SidebarProps {
  onSurahSelect: (surahNumber: number) => void;
  selectedSurah?: number | null;
  isExpanded: boolean;
  onToggle: (expanded: boolean) => void;
  availableSurahs?: number[];
}

const Sidebar: React.FC<SidebarProps> = ({
  onSurahSelect,
  selectedSurah,
  isExpanded,
  onToggle,
  availableSurahs,
}) => {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (asideRef.current?.contains(target)) return;
      onToggle(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isExpanded, onToggle]);

  const toggleSidebar = () => {
    onToggle(!isExpanded);
  };

  const handleSurahClick = (surahNumber: number) => {
    onSurahSelect(surahNumber);
  };

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  };

  const filteredSurahNames = surahNames.filter((surah) => {
    if (availableSurahs && !availableSurahs.includes(surah.number)) return false;
    return matchesSearchTokens(`${surah.en} ${surah.ar} ${surah.number}`, searchQuery);
  });

  const sidebarDirectionClass =
    language === "ar" ? "right-0 border-l" : "left-0 border-r";

  if (!isExpanded) {
    return (
      <button
        type="button"
        onClick={toggleSidebar}
        aria-label="Expand surah list"
        className={`fixed top-3 lg:top-[4.75rem] z-20 grid h-10 w-10 place-items-center rounded-xl border border-border/70 bg-card text-primary shadow-lg transition-colors hover:border-primary/50 hover:bg-primary/10 ${
          language === "ar" ? "right-3" : "left-3"
        }`}
      >
        <AppIcon icon={IconSearch} className="text-lg" />
      </button>
    );
  }

  return (
    <aside
      ref={asideRef}
      className={`z-20 fixed top-0 lg:top-16 bottom-[var(--bottom-nav-height)] ${sidebarDirectionClass} w-[84vw] border-border/80 bg-background/95 text-primary shadow-2xl backdrop-blur-md sm:w-80 md:w-[21rem]`}
      aria-label={t("listenQuran.sidebar.title")}
    >
      <div className="flex h-full min-h-0 flex-col pb-24 md:pb-28">
        <div className="sticky top-0 z-10 border-b border-border/70 bg-background/90 px-3 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSidebar}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border/70 bg-card text-primary transition-colors hover:border-primary/50 hover:bg-primary/10"
              aria-label={isExpanded ? "Collapse surah list" : "Expand surah list"}
            >
              <AppIcon icon={isExpanded ? IconX : IconSearch} className="text-lg" />
            </button>

            {isExpanded && (
              <div className="relative w-full">
                <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-muted-foreground">
                  <AppIcon icon={IconSearch} className="text-sm" />
                </span>
                <input
                  type="search"
                  placeholder={t("listenQuran.sidebar.searchPlaceholder")}
                  value={searchQuery}
                  onChange={handleSearchChange}
                  className="w-full rounded-xl border border-input bg-card py-2 ps-9 pe-3 text-foreground outline-none transition-all placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
                  aria-label={t("listenQuran.sidebar.searchPlaceholder")}
                />
              </div>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 pb-4">
            <div className="flex flex-col gap-2">
              {filteredSurahNames.length > 0 ? (
                filteredSurahNames.map((surah) => (
                  <button
                    key={surah.number}
                    onClick={() => handleSurahClick(surah.number)}
                    className={`w-full rounded-xl border px-3 py-2.5 shadow-sm transition-all duration-200 text-start ${
                      selectedSurah === surah.number
                        ? "border-primary/60 bg-primary/10"
                        : "border-border/80 bg-card/40 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-secondary"
                    }`}
                    aria-current={selectedSurah === surah.number ? "true" : "false"}
                  >
                    <span className="flex items-center gap-3">
                      <span className="inline-flex h-10 min-w-12 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
                        {language === "en" ? surah.number : toArabicNumber(surah.number)}
                      </span>
                      <span className="truncate text-base md:text-lg text-foreground">
                        {language === "en" ? surah.en : surah.ar}
                      </span>
                    </span>
                  </button>
                ))
              ) : (
                <p className="rounded-xl border border-border/80 bg-card/40 px-3 py-4 text-center text-sm text-muted-foreground">
                  {t("listenQuran.noMatchingResults")}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
