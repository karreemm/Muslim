"use client";

import { useLanguage } from "@/context/general/LanguageContext";
import { useUserProfile } from "@/context/general/UserProfileContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  useDateFormatting,
  usePrayerLocationSetup,
  usePrayerSummary,
  usePrayerTimes,
  usePrayerTimesStack,
} from "@/hooks/prayerTimes";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerLocationModal from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationModal";
import PrayerLocationPrompt from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationPrompt";
import { cn } from "@/components/ui/cn";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  formatPrayerTime,
  splitPrayerTime,
} from "@/lib/prayerDisplay";

function HomePrayerStatusContent() {
  const { language } = useLanguage();
  const { t } = useTranslation();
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
  const { rawPrayerTimes, tomorrowFajr } = usePrayerTimes({
    address,
    date: todayKey,
    language,
  });
  const summary = usePrayerSummary({
    rawPrayerTimes,
    tomorrowFajr,
    language,
  });
  const prayerTimes = PRAYER_KEYS.map((key) =>
    formatPrayerTime(rawPrayerTimes?.[key], language),
  );
  const { containerRef, probeRef, probeText, stacked } = usePrayerTimesStack(
    prayerTimes,
    "text-xs font-bold leading-tight tabular-nums sm:text-sm",
    language,
  );

  const locationModal = (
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
  );

  if (!initialized) return null;

  if (!address) {
    return (
      <>
        {locationModal}
        <div
          data-home-prayer-status=""
          className="surface-card mt-4 p-3 sm:p-4"
        >
          <PrayerLocationPrompt
            onSetLocation={handleChangeLocation}
            className="p-4 sm:p-5"
          />
        </div>
      </>
    );
  }

  if (!todayKey || !rawPrayerTimes || !summary) {
    return locationModal;
  }

  const detectedLocationName =
    location?.name?.[language] ?? location?.city?.[language] ?? null;
  const locationName = usingDetectedLocation
    ? (detectedLocationName ??
      nearestGovernorate?.[language] ??
      t("prayerTimes.currentLocation"))
    : selectedGovernorate[language];
  const displayLocationName = resolvingLocationName
    ? t("prayerTimes.locating")
    : locationName;

  return (
    <>
      {locationModal}

      <div
        data-home-prayer-status=""
        className="surface-card mt-4 p-3 sm:p-4"
      >
        <NextPrayerCard
          mode={summary.mode}
          prayerLabel={summary.prayerLabel}
          timerValue={summary.timerValue}
          titleText={t(
            summary.mode === "current"
              ? "prayerTimes.currentPrayer"
              : "prayerTimes.nextPrayer",
          )}
          locationName={displayLocationName}
          onChangeLocation={handleChangeLocation}
          className="rounded-2xl border-0 p-4 sm:p-5"
        />

        <div
          ref={containerRef}
          className="relative mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6"
        >
          <span
            ref={probeRef}
            aria-hidden="true"
            className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap text-xs font-bold leading-tight tabular-nums sm:text-sm"
          >
            {probeText}
          </span>
          {PRAYER_KEYS.map((key, index) => {
            const time = prayerTimes[index] ?? "--:--";
            const { time: clockTime, period } = splitPrayerTime(time);
            const label = PRAYER_LABELS[language][key];
            const active = key === summary.activePrayer;
            const mobileHidden = active || key === "Sunrise";

            return (
              <div
                key={key}
                data-prayer-key={key}
                className={cn(
                  "flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center sm:py-2.5",
                  mobileHidden ? "hidden sm:flex" : "flex",
                )}
              >
                <span className="text-xs font-semibold leading-none text-muted-foreground">
                  {label}
                </span>
                {stacked ? (
                  <span
                    dir="ltr"
                    className="flex flex-col items-center text-xs font-bold leading-tight tabular-nums text-foreground sm:text-sm"
                  >
                    <span>{clockTime}</span>
                    {period ? <span>{period}</span> : null}
                  </span>
                ) : (
                  <span
                    dir="ltr"
                    className="whitespace-nowrap text-xs font-bold leading-none tabular-nums text-foreground sm:text-sm"
                  >
                    {time}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default function HomePrayerStatus() {
  const { isHydrated, needsPrompt } = useUserProfile();
  if (!isHydrated || needsPrompt) return null;
  return <HomePrayerStatusContent />;
}
