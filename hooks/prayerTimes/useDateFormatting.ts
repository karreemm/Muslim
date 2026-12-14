import { useState, useEffect } from "react";
import { formatGregorianDate, formatHijriDate } from "@/lib/dateFormatting";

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
  const [date, setDate] = useState<string>(() => {
    if (initialDate) return initialDate;
    const now = new Date();
    return `${String(now.getDate()).padStart(2, "0")}-${String(
      now.getMonth() + 1,
    ).padStart(2, "0")}-${now.getFullYear()}`;
  });
  const [formattedDates, setFormattedDates] = useState<FormattedDates>(
    () =>
      initialFormattedDates ?? {
        gregorian: { en: "", ar: "" },
        hijri: { en: "", ar: "" },
      },
  );

  useEffect(() => {
    if (!initialFormattedDates || date !== initialDate) {
      setFormattedDates(buildFormattedDates(date));
    }
  }, [date, initialDate, initialFormattedDates]);

  return { formattedDates, date, setDate };
};
