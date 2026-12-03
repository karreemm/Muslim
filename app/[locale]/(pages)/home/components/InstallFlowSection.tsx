"use client";

import { useEffect, useState } from "react";

import type { TranslateFn } from "../types";
import { useLanguage } from "@/context/general/LanguageContext";
import { IconDeviceMobile } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

type InstallFlowSectionProps = {
  t: TranslateFn;
};

const INSTALLED_DISPLAY_MODES = [
  "(display-mode: standalone)",
  "(display-mode: fullscreen)",
  "(display-mode: minimal-ui)",
];

function isRunningInstalled() {
  if (typeof window === "undefined") return false;

  const installedDisplayMode = INSTALLED_DISPLAY_MODES.some((query) =>
    window.matchMedia(query).matches,
  );

  const iosStandalone =
    "standalone" in window.navigator &&
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  return installedDisplayMode || iosStandalone;
}

export default function InstallFlowSection({ t }: InstallFlowSectionProps) {
  const { language } = useLanguage();
  const [isInstalled, setIsInstalled] = useState<boolean | null>(null);

  useEffect(() => {
    const update = () => setIsInstalled(isRunningInstalled());
    update();

    const mediaQueries = INSTALLED_DISPLAY_MODES.map((query) =>
      window.matchMedia(query),
    );
    mediaQueries.forEach((media) => media.addEventListener("change", update));
    window.addEventListener("appinstalled", update);

    return () => {
      mediaQueries.forEach((media) => media.removeEventListener("change", update));
      window.removeEventListener("appinstalled", update);
    };
  }, []);

  // Wait for the browser check, and never show install steps inside the
  // installed app.
  if (isInstalled !== false) return null;

  return (
    <section className="relative block w-full lg:hidden overflow-hidden rounded-[2rem] border border-border bg-card/70 p-6 sm:p-8 backdrop-blur-md">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5" />

      <div className="relative flex flex-col gap-5">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-background/80 px-4 py-2 text-xs font-semibold text-muted-foreground shadow-sm">
          <AppIcon icon={IconDeviceMobile} className="text-primary" />
          <span>{t("home.installFlow.badge")}</span>
        </div>

        <h2 className="type-subsection">{t("home.installFlow.heading")}</h2>
        <div className="grid grid-cols-1 gap-3">
          {[1, 2, 3].map((step) => (
            <div
              key={step}
              className="relative rounded-xl border border-border bg-background/90 p-4 shadow-sm"
            >
              <div
                className={`absolute -top-2 ${language === "ar" ? "-right-1" : "-left-1"}`}
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-md">
                  {step}
                </div>
              </div>
              <p className="text-sm text-foreground mt-2 font-medium">
                {t(`home.installFlow.step${step}`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
