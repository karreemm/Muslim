"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconCheck,
  IconCloudOff,
  IconMoon,
  IconPalette,
  IconSun,
  IconUser,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import OfflineSettingsPanel from "./OfflineSettingsPanel";
import { useLanguage } from "@/context/general/LanguageContext";
import { usePalette } from "@/context/general/PaletteContext";
import { useTheme } from "@/context/general/ThemeContext";
import { useUserProfile } from "@/context/general/UserProfileContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PALETTE_PRESETS, type PaletteMode } from "@/utils/paletteEngine";

const PRESET_KEYS = Object.keys(PALETTE_PRESETS) as Exclude<PaletteMode, "custom">[];

export type SettingsTab = "profile" | "preferences" | "downloads";

type SettingsContentProps = {
  open?: boolean;
  onClose?: () => void;
  initialTab?: SettingsTab;
};

const TABS: Array<{
  id: SettingsTab;
  labelKey: string;
  icon: typeof IconUser;
}> = [
  { id: "profile", labelKey: "offline.tabProfile", icon: IconUser },
  { id: "preferences", labelKey: "offline.tabPreferences", icon: IconPalette },
  { id: "downloads", labelKey: "offline.tabDownloads", icon: IconCloudOff },
];

export function SettingsContent({
  open,
  onClose,
  initialTab,
}: SettingsContentProps) {
  const { theme, setTheme } = useTheme();
  const { palette, hue, setPalette } = usePalette();
  const { language, setLanguage, isHydrated } = useLanguage();
  const { profile, setNames } = useUserProfile();
  const { t } = useTranslation();
  const isArabic = language === "ar";

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [nameEn, setNameEn] = useState(profile.nameEn);
  const [nameAr, setNameAr] = useState(profile.nameAr);
  const [saved, setSaved] = useState(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });

  useEffect(() => {
    if (open !== false) {
      setActiveTab(initialTab ?? "profile");
      setSaved(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    setNameEn(profile.nameEn);
    setNameAr(profile.nameAr);
  }, [profile.nameEn, profile.nameAr]);

  useEffect(() => {
    const updateIndicator = () => {
      const activeIndex = TABS.findIndex((tab) => tab.id === activeTab);
      const activeTabElement = tabRefs.current[activeIndex];
      const container = tabListRef.current;
      if (!activeTabElement || !container) return;

      const containerRect = container.getBoundingClientRect();
      const tabRect = activeTabElement.getBoundingClientRect();
      if (tabRect.width === 0) return;

      setIndicatorStyle({
        left: tabRect.left - containerRect.left,
        width: tabRect.width,
      });
    };

    updateIndicator();
    const observer = new ResizeObserver(updateIndicator);
    if (tabListRef.current) observer.observe(tabListRef.current);
    window.addEventListener("resize", updateIndicator);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeTab, open, language]);

  const hueGradient = `linear-gradient(to right,${Array.from(
    { length: 13 },
    (_, index) => `hsl(${index * 30},75%,48%)`,
  ).join(",")})`;

  const chooseLanguage = (next: "ar" | "en") => {
    onClose?.();
    setLanguage(next);
  };

  const canSaveProfile = nameEn.trim() !== "" && nameAr.trim() !== "";

  const handleSaveProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSaveProfile) return;
    const savedOk = setNames({ nameEn, nameAr });
    setSaved(savedOk);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <div
        ref={tabListRef}
        role="tablist"
        aria-label={t("common.settings")}
        className="relative grid w-full shrink-0 grid-cols-3 surface-card border-border/50 bg-muted/50 p-1.5 backdrop-blur-sm"
      >
        <div
          className="pointer-events-none absolute top-1.5 bottom-1.5 bg-primary rounded-xl shadow-lg shadow-primary/25 transition-all duration-300 ease-out"
          style={{
            left: `${indicatorStyle.left}px`,
            width: `${indicatorStyle.width}px`,
          }}
        />

        {TABS.map((tab, index) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`settings-panel-${tab.id}`}
              id={`settings-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`relative z-10 flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:gap-2 sm:px-4 sm:py-3 sm:text-sm ${
                active
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <AppIcon icon={Icon} className="text-base" />
              <span className="truncate">{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1"
        data-settings-tab-scroll=""
      >
        {activeTab === "profile" ? (
          <section
            id="settings-panel-profile"
            role="tabpanel"
            aria-labelledby="settings-tab-profile"
          >
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground">
                {t("profile.nameEnLabel")}
              </span>
              <input
                value={nameEn}
                dir="ltr"
                maxLength={60}
                onChange={(event) => {
                  setNameEn(event.target.value);
                  setSaved(false);
                }}
                placeholder={t("profile.nameEnPlaceholder")}
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-foreground">
                {t("profile.nameArLabel")}
              </span>
              <input
                value={nameAr}
                dir="rtl"
                maxLength={60}
                onChange={(event) => {
                  setNameAr(event.target.value);
                  setSaved(false);
                }}
                placeholder={t("profile.nameArPlaceholder")}
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-primary" role="status">
                {saved ? t("profile.saved") : ""}
              </span>
              <Button type="submit" disabled={!canSaveProfile}>
                {t("profile.saveProfile")}
              </Button>
            </div>
          </form>
        </section>
        ) : null}

        {activeTab === "preferences" ? (
          <div
            id="settings-panel-preferences"
            role="tabpanel"
            aria-labelledby="settings-tab-preferences"
            className="space-y-6"
          >
          <section>
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              {t("common.appearance")}
            </h3>

            <div
              role="radiogroup"
              aria-label={t("common.theme")}
              className="grid grid-cols-2 gap-3"
            >
              {(["light", "dark"] as const).map((mode) => {
                const active = theme === mode;
                const Icon = mode === "light" ? IconSun : IconMoon;
                return (
                  <label
                    key={mode}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring ${
                      active
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-secondary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="settings-theme"
                      value={mode}
                      checked={active}
                      onChange={() => setTheme(mode)}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
                    />
                    <span className="flex items-center gap-2">
                      <AppIcon icon={Icon} className="text-base" />
                      {t(mode === "light" ? "common.light" : "common.dark")}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mb-2 mt-5 text-xs font-medium text-muted-foreground">
              {t("common.palette")}
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_KEYS.map((key) => {
                const preset = PALETTE_PRESETS[key];
                const active = palette === key;
                const label = isArabic ? preset.labelAr : preset.label;

                return (
                  <button
                    key={key}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => setPalette(key)}
                    className="relative h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    style={{
                      background: `hsl(${preset.hue},70%,44%)`,
                      borderColor: active ? "hsl(var(--foreground))" : "transparent",
                    }}
                  >
                    {active ? (
                      <AppIcon
                        icon={IconCheck}
                        className="absolute inset-0 m-auto text-xs text-white"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {t("common.customColor")}
              </p>
              <div dir="ltr">
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={hue}
                  aria-label={t("common.customColor")}
                  onChange={(event) =>
                    setPalette("custom", Number(event.target.value))
                  }
                  className="h-3 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-foreground"
                  style={{ background: hueGradient }}
                />
              </div>
            </div>
          </section>

          <section className="border-t border-border pt-5">
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              {t("common.language")}
            </h3>
            <div
              role="radiogroup"
              aria-label={t("common.language")}
              className="grid grid-cols-2 gap-3"
            >
              {(["ar", "en"] as const).map((locale) => {
                const active = language === locale;
                return (
                  <label
                    key={locale}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring ${
                      active
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-secondary/40"
                    } ${!isHydrated ? "cursor-wait opacity-60" : ""}`}
                  >
                    <input
                      type="radio"
                      name="settings-language"
                      value={locale}
                      disabled={!isHydrated}
                      checked={active}
                      onChange={() => chooseLanguage(locale)}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-primary disabled:cursor-wait"
                    />
                    <span className="flex items-center gap-1">
                      {t(locale === "ar" ? "common.arabic" : "common.english")}
                      <span className="text-muted-foreground">
                        ({locale === "ar" ? "ع" : "EN"})
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>
        ) : null}

        {activeTab === "downloads" ? (
          <section
            id="settings-panel-downloads"
            role="tabpanel"
            aria-labelledby="settings-tab-downloads"
          >
            <OfflineSettingsPanel />
          </section>
        ) : null}
      </div>
    </div>
  );
}
