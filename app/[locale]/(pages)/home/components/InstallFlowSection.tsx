"use client";

import { useEffect, useState } from "react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import {
  IconBrandAndroid,
  IconBrandApple,
  IconBrandChrome,
  IconBrandSafari,
  IconCheck,
  IconDeviceMobile,
  IconDeviceMobileCheck,
  IconDotsVertical,
  IconDownload,
  IconShare2,
  IconSquarePlus,
  IconToggleRight,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useLanguage } from "@/context/general/LanguageContext";
import { toArabicNumber } from "@/utils/helpers";
import type { TranslateFn } from "../types";

type InstallFlowSectionProps = {
  t: TranslateFn;
};

type InstallOS = "android" | "ios";
type DetectedOS = InstallOS | "unknown";

type InstallStep = {
  labelKey: string;
  icon: TablerIcon;
};

const INSTALL_STEPS: Record<InstallOS, InstallStep[]> = {
  android: [
    { labelKey: "home.installFlow.androidStep1", icon: IconBrandChrome },
    { labelKey: "home.installFlow.androidStep2", icon: IconDotsVertical },
    { labelKey: "home.installFlow.androidStep3", icon: IconDownload },
    { labelKey: "home.installFlow.androidStep4", icon: IconCheck },
    { labelKey: "home.installFlow.androidStep5", icon: IconDeviceMobileCheck },
  ],
  ios: [
    { labelKey: "home.installFlow.iosStep1", icon: IconBrandSafari },
    { labelKey: "home.installFlow.iosStep2", icon: IconShare2 },
    { labelKey: "home.installFlow.iosStep3", icon: IconSquarePlus },
    { labelKey: "home.installFlow.iosStep4", icon: IconToggleRight },
    { labelKey: "home.installFlow.iosStep5", icon: IconDeviceMobile },
  ],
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

function detectMobileOS(): DetectedOS {
  if (typeof navigator === "undefined") return "unknown";

  const userAgent = navigator.userAgent.toLowerCase();
  if (userAgent.includes("android")) return "android";

  const isIOS =
    /iphone|ipad|ipod/.test(userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  return isIOS ? "ios" : "unknown";
}

export default function InstallFlowSection({ t }: InstallFlowSectionProps) {
  const { language } = useLanguage();
  const [isInstalled, setIsInstalled] = useState<boolean | null>(null);
  const [detectedOS, setDetectedOS] = useState<DetectedOS>("unknown");
  const [selectedOS, setSelectedOS] = useState<InstallOS>("android");

  useEffect(() => {
    const update = () => setIsInstalled(isRunningInstalled());
    update();

    const os = detectMobileOS();
    setDetectedOS(os);
    if (os !== "unknown") setSelectedOS(os);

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

  const steps = INSTALL_STEPS[selectedOS];
  const isAndroid = selectedOS === "android";
  const accentClass = "bg-primary text-primary-foreground";
  const number = (value: number) =>
    language === "ar" ? toArabicNumber(value) : `${value}`;

  return (
    <section className="relative block w-full lg:hidden overflow-hidden rounded-[2rem] border border-border bg-card/70 p-6 sm:p-8 backdrop-blur-md">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5" />

      <div className="relative flex flex-col gap-5">
        <h2 className="type-subsection">
          {t("home.installFlow.heading")
            .split(/(مسلم|Muslim)/g)
            .map((part, index) =>
              part === "مسلم" || part === "Muslim" ? (
                <span key={index} className="text-primary">
                  {part}
                </span>
              ) : (
                part
              ),
            )}
        </h2>

        {detectedOS === "unknown" ? (
          <div
            role="tablist"
            aria-label={t("home.installFlow.chooseDevice")}
            className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isAndroid}
              onClick={() => setSelectedOS("android")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isAndroid
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <AppIcon icon={IconBrandAndroid} className="text-base" />
              <span>{t("home.installFlow.android")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isAndroid}
              onClick={() => setSelectedOS("ios")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                !isAndroid
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <AppIcon icon={IconBrandApple} className="text-base" />
              <span>{t("home.installFlow.ios")}</span>
            </button>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-border bg-background/90 shadow-sm">
          <div
            className={`flex items-center justify-between px-4 py-3 ${accentClass}`}
          >
            <span className="text-sm font-bold">
              {t(
                isAndroid
                  ? "home.installFlow.android"
                  : "home.installFlow.ios",
              )}
            </span>
            <AppIcon
              icon={isAndroid ? IconBrandAndroid : IconBrandApple}
              className="text-2xl"
            />
          </div>

          <ol className="divide-y divide-border/50">
            {steps.map((step, index) => (
              <li
                key={step.labelKey}
                className="flex items-start gap-3 px-4 py-3"
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${accentClass}`}
                >
                  {number(index + 1)}
                </span>
                <p className="flex-1 text-sm font-medium leading-relaxed text-foreground">
                  {t(step.labelKey)}
                </p>
                <AppIcon
                  icon={step.icon}
                  className="mt-0.5 ms-3 text-lg text-muted-foreground"
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
