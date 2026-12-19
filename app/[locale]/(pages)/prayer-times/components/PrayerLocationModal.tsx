"use client";

import { Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { IconCurrentLocation } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { useTranslation } from "@/hooks/general/useTranslation";
import type {
  LocationErrorCode,
} from "@/hooks/general/useUserLocation";
import GovernorateSelector from "./GovernorateSelector";

interface Governorate {
  en: string;
  ar: string;
}

interface PrayerLocationModalProps {
  isOpen: boolean;
  step: "choose" | "locating";
  error: LocationErrorCode | null;
  language: "ar" | "en";
  selectedGovernorate: Governorate;
  onGovernorateChange: (governorate: Governorate) => void;
  onConfirmGovernorate: () => void;
  onUseMyLocation: () => void;
}

const LOCATION_ERROR_KEYS: Record<LocationErrorCode, string> = {
  "permission-denied": "prayerTimes.locationDenied",
  "position-unavailable": "prayerTimes.locationUnavailable",
  timeout: "prayerTimes.locationTimeout",
  unsupported: "prayerTimes.locationUnavailable",
  "insecure-context": "prayerTimes.locationInsecure",
  "invalid-coordinates": "prayerTimes.locationInvalid",
  unknown: "prayerTimes.locationUnavailable",
};

export default function PrayerLocationModal({
  isOpen,
  step,
  error,
  language,
  selectedGovernorate,
  onGovernorateChange,
  onConfirmGovernorate,
  onUseMyLocation,
}: PrayerLocationModalProps) {
  const { t } = useTranslation();
  const isArabic = language === "ar";

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[1000]" onClose={() => {}}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-background/30 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95 translate-y-8"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-8"
            >
              <Dialog.Panel
                dir={isArabic ? "rtl" : "ltr"}
                className="w-full max-w-md transform overflow-visible rounded-3xl bg-card/95 text-card-foreground shadow-2xl border border-border/50 backdrop-blur-2xl transition-all"
              >
                <div className="relative overflow-hidden rounded-t-3xl bg-gradient-to-br from-primary via-primary/95 to-primary/80 px-6 pt-8 pb-8">
                  <div className="absolute inset-0 opacity-10">
                    <div className="absolute top-0 right-0 h-32 w-32 translate-x-16 -translate-y-16 rounded-full bg-white blur-3xl" />
                    <div className="absolute bottom-0 left-0 h-40 w-40 -translate-x-20 translate-y-20 rounded-full bg-white blur-3xl" />
                  </div>

                  <div className="relative flex flex-col items-center text-center">
                    <Dialog.Title className="type-compact text-primary-foreground">
                      {t("prayerTimes.locationModalTitle")}
                    </Dialog.Title>
                  </div>
                </div>

                <div className="px-6 py-6">
                  {step === "locating" ? (
                    <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                      <div className="relative h-14 w-14">
                        <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
                        <div className="absolute inset-0 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                      </div>
                      <p className="text-sm font-medium text-muted-foreground">
                        {t("prayerTimes.locationModalLocating")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {error ? (
                        <div
                          role="alert"
                          className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                        >
                          {t(LOCATION_ERROR_KEYS[error])}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        onClick={onUseMyLocation}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
                      >
                        <AppIcon icon={IconCurrentLocation} className="text-base" />
                        {t("prayerTimes.useMyLocation")}
                      </button>

                      <div className="flex items-center gap-3">
                        <div className="h-px flex-1 bg-border/60" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {t("prayerTimes.or")}
                        </span>
                        <div className="h-px flex-1 bg-border/60" />
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {t("prayerTimes.selectGovernorate")}
                        </p>
                        <GovernorateSelector
                          selectedGovernorate={selectedGovernorate}
                          onGovernorateChange={onGovernorateChange}
                          language={language}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={onConfirmGovernorate}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all duration-200 hover:bg-primary/90 active:scale-[0.98]"
                      >
                        {t("prayerTimes.confirmGovernorate")}
                      </button>
                    </div>
                  )}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
