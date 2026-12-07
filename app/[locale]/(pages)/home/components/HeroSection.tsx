"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { MuslimLogo } from "@/components/icons/MuslimLogo";
import { KhatmaNameModal } from "@/components/khatmat/KhatmaNameModal";
import { useLanguage } from "@/context/general/LanguageContext";
import { useKhatmat } from "@/context/features/KhatmatContext";
import { defaultKhatmaNames } from "@/lib/khatmat";
import { localizePath } from "@/lib/i18n";
import { showAppLoader } from "@/lib/loading";
import { GeometricPattern } from "@/utils/decorations";
import type { ArrowIcon, TranslateFn } from "../types";

type HeroSectionProps = {
  t: TranslateFn;
  arrowIcon: ArrowIcon;
};

export default function HeroSection({ t }: HeroSectionProps) {
  const router = useRouter();
  const { language } = useLanguage();
  const { khatmas, latestKhatma, createKhatma } = useKhatmat();
  const [startOpen, setStartOpen] = useState(false);

  const nextOrdinal = useMemo(
    () => khatmas.reduce((max, item) => Math.max(max, item.ordinal), 0) + 1,
    [khatmas],
  );
  const defaultNames = useMemo(
    () => defaultKhatmaNames(nextOrdinal),
    [nextOrdinal],
  );

  const openKhatma = (id: string) => {
    showAppLoader();
    router.push(localizePath(language, `/read-quran/khatma/${id}`));
  };

  const handleStart = (names: { nameAr: string; nameEn: string }) => {
    const khatma = createKhatma(names);
    setStartOpen(false);
    openKhatma(khatma.id);
  };

  return (
    <>
      <section className="relative overflow-hidden rounded-[2.5rem] border border-border bg-card/80 backdrop-blur-md shadow-2xl shadow-primary/5">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/10" />

        <GeometricPattern className="text-primary/5 w-64 h-64 -top-20 -right-20 rotate-12" />
        <GeometricPattern className="text-accent/5 w-48 h-48 -bottom-10 -left-10 -rotate-12" />
        <GeometricPattern className="text-primary/5 w-32 h-32 top-20 right-20 rotate-45 opacity-50" />

        <div className="relative flex flex-col items-center justify-center text-center px-6 py-12 sm:py-16">
          <div className="mb-6 flex items-center justify-center gap-2">
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary shadow-lg shadow-primary/10">
              <MuslimLogo className="text-3xl sm:text-4xl" />
            </div>
            <span className="md:hidden mt-1 text-primary text-3xl font-bold">
              {t("home.brandName")}
            </span>
          </div>

          <h1
            className="type-display leading-[1.15] text-foreground max-w-4xl"
            style={{ textWrap: "balance" }}
          >
            {t("home.hero.title")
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
          </h1>

          <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
            {latestKhatma ? (
              <button
                type="button"
                onClick={() => openKhatma(latestKhatma.id)}
                className="group inline-flex items-center gap-2 rounded-2xl bg-primary px-7 py-4 text-sm font-semibold text-primary-foreground transition-all duration-300 hover:shadow-lg hover:shadow-primary/25 hover:-translate-y-0.5 active:translate-y-0 w-full sm:w-auto justify-center"
              >
                <span>{t("khatmat.continueLatest")}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setStartOpen(true)}
              className={`group inline-flex items-center gap-2 rounded-2xl px-7 py-4 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 w-full sm:w-auto justify-center ${
                latestKhatma
                  ? "border border-border bg-background/80 text-foreground hover:bg-secondary/50 hover:border-primary/30 backdrop-blur-sm"
                  : "bg-primary text-primary-foreground hover:shadow-lg hover:shadow-primary/25"
              }`}
            >
              <span>{t("khatmat.startNew")}</span>
            </button>
          </div>
        </div>
      </section>

      <KhatmaNameModal
        open={startOpen}
        mode="create"
        defaultNameAr={defaultNames.nameAr}
        defaultNameEn={defaultNames.nameEn}
        onClose={() => setStartOpen(false)}
        onConfirm={handleStart}
      />
    </>
  );
}
