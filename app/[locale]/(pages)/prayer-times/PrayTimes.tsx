"use client";

import React, { useCallback, useState } from "react";

import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  useDateFormatting,
  usePrayerLocationSetup,
  usePrayerSummary,
  usePrayerTimes,
} from "@/hooks/prayerTimes";
import PrayerLocationModal from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationModal";
import PrayerTimesHeader from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesHeader";
import PrayerLocationPrompt from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationPrompt";
import PrayerDateNavigator from "@/app/[locale]/(pages)/prayer-times/components/PrayerDateNavigator";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerTimesGrid from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesGrid";
import {
  NextPrayerCardSkeleton,
  PrayerTimesGridSkeleton,
} from "@/app/[locale]/(pages)/prayer-times/components/PrayerTimesSkeletons";
import { PageShell } from "@/components/ui/PageShell";
import { addDaysToDateKey } from "@/lib/services/prayerTimes/calculatePrayerTimes";

export default function PrayerTimes() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const {
    address,
    initialized,
    selectedGovernorate,
    setSelectedGovernorate,
    location,
    nearestGovernorate,
    usingDetectedLocation,
    resolvingLocationName,
    targetTimeZone,
    modalOpen,
    modalStep,
    modalError,
    handleChangeLocation,
    handleConfirmGovernorate,
    handleUseMyLocation,
  } = usePrayerLocationSetup();

  const { date: todayKey } = useDateFormatting(
    undefined,
    undefined,
    targetTimeZone,
  );
  const activeDateKey = selectedDate ?? todayKey;
  const isToday = Boolean(todayKey) && activeDateKey === todayKey;

  const { rawPrayerTimes, tomorrowFajr, error: prayerTimesError } =
    usePrayerTimes({
      address,
      date: activeDateKey,
      language,
    });

  const summary = usePrayerSummary({
    rawPrayerTimes: isToday ? rawPrayerTimes : null,
    tomorrowFajr: isToday ? tomorrowFajr : null,
    language,
  });

  const detectedLocationName =
    location?.name?.[language] ?? location?.city?.[language] ?? null;
  const locationName = usingDetectedLocation
    ? (detectedLocationName ??
      nearestGovernorate?.[language] ??
      t("prayerTimes.currentLocation"))
    : selectedGovernorate[language];

  const handlePreviousDay = useCallback(() => {
    if (!activeDateKey) return;
    const next = addDaysToDateKey(activeDateKey, -1);
    setSelectedDate(next === todayKey ? null : next);
  }, [activeDateKey, todayKey]);

  const handleNextDay = useCallback(() => {
    if (!activeDateKey) return;
    const next = addDaysToDateKey(activeDateKey, 1);
    setSelectedDate(next === todayKey ? null : next);
  }, [activeDateKey, todayKey]);

  const handleToday = useCallback(() => {
    setSelectedDate(null);
  }, []);

  const showSkeletons =
    !rawPrayerTimes || (isToday && summary === null);
  const needsLocation = initialized && !address;

  const errorMessage = prayerTimesError ? (
    <div className="flex items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10 p-6">
      <p className="text-center text-sm font-medium text-destructive">
        {prayerTimesError}
      </p>
    </div>
  ) : null;

  return (
    <>
      <PageShell
        width="medium"
        className="min-h-0"
        containerClassName="flex flex-col gap-4 sm:gap-5"
      >
        <PrayerTimesHeader
          title={t("prayerTimes.title")}
          locationName={initialized && address ? locationName : undefined}
          resolvingLocationName={resolvingLocationName}
          onChangeLocation={handleChangeLocation}
        />

        {(!initialized || address) && activeDateKey ? (
          <PrayerDateNavigator
            dateKey={activeDateKey}
            language={language}
            isToday={isToday}
            onPrevious={handlePreviousDay}
            onNext={handleNextDay}
            onToday={handleToday}
          />
        ) : null}

        {needsLocation ? (
          <PrayerLocationPrompt onSetLocation={handleChangeLocation} />
        ) : (
          <>
            {errorMessage}

            {!prayerTimesError && showSkeletons ? (
              <>
                {isToday ? <NextPrayerCardSkeleton /> : null}
                <PrayerTimesGridSkeleton />
              </>
            ) : null}

            {!prayerTimesError && !showSkeletons && rawPrayerTimes ? (
              <>
                {isToday && summary ? (
                  <NextPrayerCard
                    mode={summary.mode}
                    prayerLabel={summary.prayerLabel}
                    timerValue={summary.timerValue}
                    titleText={t(
                      summary.mode === "current"
                        ? "prayerTimes.currentPrayer"
                        : "prayerTimes.nextPrayer",
                    )}
                  />
                ) : null}

                <PrayerTimesGrid
                  language={language}
                  rawPrayerTimes={rawPrayerTimes}
                  highlightedPrayer={
                    isToday ? (summary?.activePrayer ?? null) : null
                  }
                />
              </>
            ) : null}
          </>
        )}
      </PageShell>

      <PrayerLocationModal
        isOpen={modalOpen}
        step={modalStep}
        error={modalError}
        language={language}
        selectedGovernorate={selectedGovernorate}
        onGovernorateChange={setSelectedGovernorate}
        onConfirmGovernorate={handleConfirmGovernorate}
        onUseMyLocation={handleUseMyLocation}
      />
    </>
  );
}
