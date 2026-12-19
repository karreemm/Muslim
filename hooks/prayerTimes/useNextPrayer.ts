import { useEffect, useState } from "react";
import type { PrayerTimings } from "./usePrayerTimes";
import {
  formatDuration,
  getPrayerWindowState,
  type CalculablePrayer,
  type PrayerWindowState,
} from "./prayerWindow";

interface UseNextPrayerReturn {
  nextPrayer: CalculablePrayer | null;
  currentPrayer: CalculablePrayer | null;
  currentPrayerStart: string | null;
  isCurrentWindow: boolean;
  timeRemaining: string;
  elapsedTime: string;
}

const EMPTY_STATE: PrayerWindowState = {
  currentPrayer: null,
  currentPrayerStart: null,
  elapsedSeconds: 0,
  nextPrayer: null,
  nextPrayerStart: null,
  remainingSeconds: 0,
  isCurrentWindow: false,
};

export const useNextPrayer = (
  prayerTimes: PrayerTimings | null,
  tomorrowFajr?: string | null,
): UseNextPrayerReturn => {
  const [state, setState] = useState<PrayerWindowState>(EMPTY_STATE);

  useEffect(() => {
    if (!prayerTimes) {
      setState(EMPTY_STATE);
      return;
    }

    const update = () => {
      setState(getPrayerWindowState(prayerTimes, new Date(), undefined, tomorrowFajr));
    };

    update();
    const interval = setInterval(update, 1000);

    return () => clearInterval(interval);
  }, [prayerTimes, tomorrowFajr]);

  return {
    nextPrayer: state.nextPrayer,
    currentPrayer: state.currentPrayer,
    currentPrayerStart: state.currentPrayerStart,
    isCurrentWindow: state.isCurrentWindow,
    timeRemaining: formatDuration(state.remainingSeconds),
    elapsedTime: formatDuration(state.elapsedSeconds),
  };
};
