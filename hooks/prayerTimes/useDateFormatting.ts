import { useState, useEffect } from "react";
import {
  formatGregorianDate,
  formatHijriDate,
  formatLocalDateKey,
  millisecondsUntilNextLocalMidnight,
} from "@/lib/dateFormatting";
import { getDateKeyInTimeZone } from "@/lib/services/prayerTimes/calculatePrayerTimes";

export interface FormattedDates {
  gregorian: {
    en: string;
    ar: string;
  };
  hijri: {
    en: string;
    ar: string;
  };
}

export interface UseDateFormattingReturn {
  formattedDates: FormattedDates;
  date: string;
  setDate: (date: string) => void;
}

const EMPTY_FORMATTED_DATES: FormattedDates = {
  gregorian: { en: "", ar: "" },
  hijri: { en: "", ar: "" },
};

function buildFormattedDates(date: string): FormattedDates {
  return {
    gregorian: {
      en: formatGregorianDate(date, "en"),
      ar: formatGregorianDate(date, "ar"),
    },
    hijri: {
      en: formatHijriDate(date, "en"),
      ar: formatHijriDate(date, "ar"),
    },
  };
}

export const useDateFormatting = (
  initialDate?: string,
  initialFormattedDates?: FormattedDates,
  timeZone?: string,
): UseDateFormattingReturn => {
  const [date, setDate] = useState<string>(() => {
    if (initialDate) return initialDate;
    if (timeZone) return "";
    return formatLocalDateKey();
  });
  const [formattedDates, setFormattedDates] = useState<FormattedDates>(() => {
    if (initialFormattedDates) return initialFormattedDates;
    if (initialDate) return buildFormattedDates(initialDate);
    if (timeZone) return EMPTY_FORMATTED_DATES;
    return buildFormattedDates(formatLocalDateKey());
  });

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;

    const syncToday = () => {
      const today = timeZone
        ? getDateKeyInTimeZone(timeZone)
        : formatLocalDateKey();
      setDate((current) => (current === today ? current : today));
    };

    const scheduleMidnightSync = () => {
      const now = new Date();
      const delay = Math.max(
        1000,
        millisecondsUntilNextLocalMidnight(now) + 1000,
      );
      midnightTimer = setTimeout(() => {
        syncToday();
        scheduleMidnightSync();
      }, delay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") syncToday();
    };

    syncToday();
    if (timeZone) {
      interval = setInterval(syncToday, 60_000);
    } else {
      scheduleMidnightSync();
    }
    window.addEventListener("focus", syncToday);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      if (interval) clearInterval(interval);
      window.removeEventListener("focus", syncToday);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [timeZone]);

  useEffect(() => {
    if (!date) return;
    if (!initialFormattedDates || date !== initialDate) {
      setFormattedDates(buildFormattedDates(date));
    }
  }, [date, initialDate, initialFormattedDates]);

  return { formattedDates, date, setDate };
};
