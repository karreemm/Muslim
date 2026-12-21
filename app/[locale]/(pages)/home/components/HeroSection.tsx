"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconCalendarSmile,
  IconUser,
} from "@tabler/icons-react";

import {
  KhatmaNameModal,
  type KhatmaModalResult,
} from "@/components/khatmat/KhatmaNameModal";
import { formatAyahRef } from "@/components/khatmat/WirdInfoBar";
import { MuslimLogo } from "@/components/icons/MuslimLogo";
import HomePrayerStatus from "./HomePrayerStatus";
import { useLanguage } from "@/context/general/LanguageContext";
import { useUserProfile } from "@/context/general/UserProfileContext";
import { useKhatmat } from "@/context/features/KhatmatContext";
import { useDateFormatting, type FormattedDates } from "@/hooks/prayerTimes";
import { defaultKhatmaNames } from "@/lib/khatmat";
import { localizePath } from "@/lib/i18n";
import { showAppLoader } from "@/lib/loading";
import { getWirdDayStatus } from "@/lib/wird/wird";
import type { ArrowIcon, TranslateFn } from "../types";

type HeroSectionProps = {
  t: TranslateFn;
  arrowIcon: ArrowIcon;
  initialDate: string;
  initialFormattedDates: FormattedDates;
};

export default function HeroSection({
  t,
  initialDate,
  initialFormattedDates,
}: HeroSectionProps) {
  const router = useRouter();
  const { language } = useLanguage();
  const { profile } = useUserProfile();
  const { formattedDates, date } = useDateFormatting(
    initialDate,
    initialFormattedDates,
  );
  const { khatmas, createKhatma } = useKhatmat();
  const [startOpen, setStartOpen] = useState(false);
  const greetingRef = useRef<HTMLHeadingElement>(null);
  const [greetingWrapped, setGreetingWrapped] = useState(false);

  const nextOrdinal = useMemo(
    () => khatmas.reduce((max, item) => Math.max(max, item.ordinal), 0) + 1,
    [khatmas],
  );
  const defaultNames = useMemo(
    () => defaultKhatmaNames(nextOrdinal),
    [nextOrdinal],
  );
  const isArabic = language === "ar";
  const todayWirds = useMemo(() => {
    if (!date) return [];
    return khatmas
      .map((khatma) => ({
        khatma,
        status: getWirdDayStatus(khatma, date),
      }))
      .filter(
        (
          item,
        ): item is {
          khatma: (typeof khatmas)[number];
          status: NonNullable<ReturnType<typeof getWirdDayStatus>>;
        } => Boolean(item.status && item.khatma.wird?.enabled),
      )
      .sort((a, b) => Number(a.status.completed) - Number(b.status.completed));
  }, [date, khatmas]);

  const openKhatma = (id: string) => {
    showAppLoader();
    router.push(localizePath(language, `/read-quran/khatma/${id}`));
  };

  const handleStart = (result: KhatmaModalResult) => {
    const khatma = createKhatma(result);
    setStartOpen(false);
    openKhatma(khatma.id);
  };

  const activeName =
    language === "ar" ? profile.nameAr.trim() : profile.nameEn.trim();
  const greeting = activeName
    ? t("home.hero.greeting", { name: activeName })
    : t("home.hero.defaultGreeting");
  const initial = activeName ? Array.from(activeName)[0] : "";
  const avatarLetter =
    language === "en" ? initial.toLocaleUpperCase("en") : initial;
  const hijriDate =
    language === "ar" ? formattedDates.hijri.ar : formattedDates.hijri.en;
  const gregorianDate =
    language === "ar"
      ? formattedDates.gregorian.ar
      : formattedDates.gregorian.en;

  useEffect(() => {
    const element = greetingRef.current;
    if (!element) return;

    const measure = () => {
      const styles = window.getComputedStyle(element);
      const fontSize = Number.parseFloat(styles.fontSize) || 16;
      const lineHeight = Number.parseFloat(styles.lineHeight) || fontSize * 1.4;
      const height = element.getBoundingClientRect().height;
      setGreetingWrapped(height > lineHeight * 1.5);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [greeting, language]);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex justify-center lg:hidden">
        <MuslimLogo size={46} />
      </div>

      <section className="relative rounded-[2.5rem] border border-border bg-card/80 shadow-2xl shadow-primary/5 backdrop-blur-md">
        <div className="relative px-6 py-8 text-start sm:px-8 sm:py-10">
          <div
            className={`flex gap-2 sm:gap-3 ${
              greetingWrapped ? "items-start" : "items-center"
            }`}
          >
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 p-0 text-sm font-bold leading-none text-primary shadow-sm sm:h-8 sm:w-8 sm:text-base"
              aria-hidden={Boolean(avatarLetter)}
            >
              {avatarLetter ? (
                <span
                  className={`block leading-none ${
                    language === "ar"
                      ? "translate-y-[0.11em]"
                      : "translate-y-[0.02em]"
                  }`}
                >
                  {avatarLetter}
                </span>
              ) : (
                <IconUser className="h-4 w-4" aria-hidden="true" />
              )}
            </div>

            <h1
              ref={greetingRef}
              className="type-card min-w-0 flex-1 leading-snug text-foreground"
            >
              {greeting}
            </h1>
          </div>

          <div className="mt-2 flex items-center gap-2 text-muted-foreground sm:gap-3">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center sm:h-8 sm:w-8"
              aria-hidden="true"
            >
              <IconCalendarSmile className="h-4 w-4 shrink-0" />
            </span>
            <p className="min-w-0 flex-1 text-xs font-semibold leading-snug sm:text-sm">
              {hijriDate} / {gregorianDate}
            </p>
          </div>

          <HomePrayerStatus />

          {todayWirds.length > 0 ? (
            <div className="mt-5 flex flex-col gap-2">
              {todayWirds.map(({ khatma, status }) => {
                const khatmaName = isArabic ? khatma.nameAr : khatma.nameEn;
                const percent = status.completed
                  ? 100
                  : status.progressPercent;
                return (
                  <button
                    key={khatma.id}
                    type="button"
                    onClick={() => openKhatma(khatma.id)}
                    className="surface-card group flex w-full items-center gap-3 p-3 text-start transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md hover:shadow-primary/10 active:translate-y-0"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {khatmaName}
                        </span>
                        <span
                          className={`shrink-0 text-xs font-semibold ${
                            status.completed
                              ? "text-primary"
                              : "text-muted-foreground"
                          }`}
                        >
                          {status.completed
                            ? t("khatmat.todayWirdCompleted")
                            : `${percent}%`}
                        </span>
                      </span>
                      {!status.completed ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {t("khatmat.todayWird")}:{" "}
                          {t("khatmat.wirdRange", {
                            start: formatAyahRef(status.start, isArabic),
                            end: formatAyahRef(status.end, isArabic),
                          })}
                        </span>
                      ) : null}
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
            <button
              type="button"
              onClick={() => setStartOpen(true)}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-7 py-4 text-sm font-semibold text-primary-foreground transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/25 active:translate-y-0 sm:w-auto"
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
    </div>
  );
}
