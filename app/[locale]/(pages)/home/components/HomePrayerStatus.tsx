"use client";

import { useLanguage } from "@/context/general/LanguageContext";
import { useUserProfile } from "@/context/general/UserProfileContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  useDateFormatting,
  usePrayerLocationSetup,
  usePrayerSummary,
  usePrayerTimes,
} from "@/hooks/prayerTimes";
import NextPrayerCard from "@/app/[locale]/(pages)/prayer-times/components/NextPrayerCard";
import PrayerLocationModal from "@/app/[locale]/(pages)/prayer-times/components/PrayerLocationModal";
import { cn } from "@/components/ui/cn";
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  formatPrayerTime,
} from "@/lib/prayerDisplay";

function HomePrayerStatusContent() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    address,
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

  if (!address || !todayKey || !rawPrayerTimes || !summary) {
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
          prayerTime={summary.prayerTime}
          timerValue={summary.timerValue}
          titleText={t(
            summary.mode === "current"
              ? "prayerTimes.currentPrayer"
              : "prayerTimes.nextPrayer",
          )}
          timerLabel={t(summary.timerLabelKey)}
          locationName={displayLocationName}
          onChangeLocation={handleChangeLocation}
          className="rounded-2xl border-0 p-4 sm:p-5"
        />

        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {PRAYER_KEYS.map((key) => {
            const time = formatPrayerTime(rawPrayerTimes[key], language);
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
                <span
                  dir="ltr"
                  className="text-xs font-bold leading-none tabular-nums text-foreground sm:text-sm"
                >
                  {time}
                </span>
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
