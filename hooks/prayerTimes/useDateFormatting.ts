import { useState, useEffect } from "react";
import {
  formatGregorianDate,
  formatHijriDate,
  formatLocalDateKey,
  millisecondsUntilNextLocalMidnight,
} from "@/lib/dateFormatting";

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
): UseDateFormattingReturn => {
  const [date, setDate] = useState<string>(
    () => initialDate ?? formatLocalDateKey(),
  );
  const [formattedDates, setFormattedDates] = useState<FormattedDates>(
    () =>
      initialFormattedDates ?? {
        gregorian: { en: "", ar: "" },
        hijri: { en: "", ar: "" },
      },
  );

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;

    const syncToday = () => {
      const today = formatLocalDateKey();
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
    scheduleMidnightSync();
    window.addEventListener("focus", syncToday);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      window.removeEventListener("focus", syncToday);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!initialFormattedDates || date !== initialDate) {
      setFormattedDates(buildFormattedDates(date));
    }
  }, [date, initialDate, initialFormattedDates]);

  return { formattedDates, date, setDate };
};
