"use client";

import {
  IconCheck,
  IconLanguage,
  IconMoon,
  IconPalette,
  IconSun,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useLanguage } from "@/context/general/LanguageContext";
import { usePalette } from "@/context/general/PaletteContext";
import { useTheme } from "@/context/general/ThemeContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PALETTE_PRESETS, type PaletteMode } from "@/utils/paletteEngine";

const PRESET_KEYS = Object.keys(PALETTE_PRESETS) as Exclude<PaletteMode, "custom">[];

type SettingsContentProps = {
  onClose?: () => void;
};

export function SettingsContent({ onClose }: SettingsContentProps) {
  const { theme, setTheme } = useTheme();
  const { palette, hue, setPalette } = usePalette();
  const { language, setLanguage, isHydrated } = useLanguage();
  const { t } = useTranslation();
  const isArabic = language === "ar";

  const hueGradient = `linear-gradient(to right,${Array.from(
    { length: 13 },
    (_, index) => `hsl(${index * 30},75%,48%)`,
  ).join(",")})`;

  const chooseLanguage = (next: "ar" | "en") => {
    onClose?.();
    setLanguage(next);
  };

  return (
    <div className="space-y-6">
      <section className="border-t border-border pt-6 first:border-t-0 first:pt-0">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <AppIcon
            icon={theme === "dark" ? IconMoon : IconSun}
            className="text-base text-primary"
          />
          {t("common.theme")}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {(["light", "dark"] as const).map((mode) => {
            const active = theme === mode;
            const Icon = mode === "light" ? IconSun : IconMoon;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(mode)}
                className={`flex items-center justify-between rounded-xl border px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:bg-secondary/40"
                }`}
              >
                <span className="flex items-center gap-2">
                  <AppIcon icon={Icon} className="text-base" />
                  {t(mode === "light" ? "common.light" : "common.dark")}
                </span>
                {active ? <AppIcon icon={IconCheck} className="text-sm" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border pt-6 first:border-t-0 first:pt-0">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <AppIcon icon={IconPalette} className="text-base text-primary" />
          {t("common.palette")}
        </h3>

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
                    className="absolute inset-0 m-auto text-[9px] text-white"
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
              onChange={(event) => setPalette("custom", Number(event.target.value))}
              className="h-3 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-foreground [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-foreground"
              style={{ background: hueGradient }}
            />
          </div>
        </div>
      </section>

      <section className="border-t border-border pt-6 first:border-t-0 first:pt-0">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <AppIcon icon={IconLanguage} className="text-base text-primary" />
          {t("common.language")}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {(["ar", "en"] as const).map((locale) => {
            const active = language === locale;
            return (
              <button
                key={locale}
                type="button"
                disabled={!isHydrated}
                aria-pressed={active}
                onClick={() => chooseLanguage(locale)}
                className={`flex items-center justify-between rounded-xl border px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60 ${
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:bg-secondary/40"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary/60 text-xs">
                    {locale === "ar" ? "ع" : "EN"}
                  </span>
                  {t(locale === "ar" ? "common.arabic" : "common.english")}
                </span>
                {active ? <AppIcon icon={IconCheck} className="text-sm" /> : null}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
