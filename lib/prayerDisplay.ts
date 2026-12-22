export const PRAYER_KEYS = [
  "Fajr",
  "Sunrise",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
] as const;

export type PrayerKey = (typeof PRAYER_KEYS)[number];

export const PRAYER_LABELS: Record<
  "en" | "ar",
  Record<PrayerKey, string>
> = {
  en: {
    Fajr: "Fajr",
    Sunrise: "Sunrise",
    Dhuhr: "Dhuhr",
    Asr: "Asr",
    Maghrib: "Maghrib",
    Isha: "Isha",
  },
  ar: {
    Fajr: "الفجر",
    Sunrise: "الشروق",
    Dhuhr: "الظهر",
    Asr: "العصر",
    Maghrib: "المغرب",
    Isha: "العشاء",
  },
};

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

function getLocaleTag(language: "en" | "ar"): string {
  return language === "ar" ? "ar-EG" : "en-US";
}

function getClockFormatter(language: "en" | "ar"): Intl.DateTimeFormat {
  const key = getLocaleTag(language);
  let formatter = clockFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(key, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    });
    clockFormatters.set(key, formatter);
  }
  return formatter;
}

/** Formats a raw `HH:MM` prayer time into localized 12-hour display. */
export function formatPrayerTime(
  rawTime: string | undefined,
  language: "en" | "ar",
): string {
  if (!rawTime) return "--:--";
  const match = /^(\d{1,2}):(\d{2})/.exec(rawTime.trim());
  if (!match) return "--:--";
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return "--:--";
  }
  return getClockFormatter(language).format(
    new Date(Date.UTC(2000, 0, 1, hours, minutes)),
  );
}

/**
 * Splits a formatted 12-hour time into its clock value and meridiem
 * (`11:54`, `AM` or `١١:٥٤`, `ص`) so prayer rows can stack the meridiem
 * consistently on a second line.
 */
export function splitPrayerTime(formatted: string): {
  time: string;
  period: string;
} {
  const trimmed = formatted.trim();
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace === -1) {
    return { time: trimmed, period: "" };
  }
  return {
    time: trimmed.slice(0, lastSpace),
    period: trimmed.slice(lastSpace + 1),
  };
}

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** Converts Western digits in a duration (`HH:MM:SS`) to Arabic-Indic. */
export function formatPrayerTimer(
  value: string,
  language: "en" | "ar",
): string {
  const spaced = value.split(":").join(" : ");
  if (language !== "ar") return spaced;
  return spaced.replace(
    /\d/g,
    (digit) => ARABIC_DIGITS[Number(digit)] ?? digit,
  );
}

export interface PrayerDateLabels {
  gregorian: string;
  hijri: string;
}

/** Localized weekday/Gregorian and Hijri labels for a DD-MM-YYYY date key. */
export function formatPrayerDateLabels(
  dateKey: string,
  language: "en" | "ar",
): PrayerDateLabels {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateKey);
  if (!match) return { gregorian: dateKey, hijri: dateKey };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { gregorian: dateKey, hijri: dateKey };
  }

  const localeTag = getLocaleTag(language);
  const gregorian = new Intl.DateTimeFormat(localeTag, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    calendar: "gregory",
    timeZone: "UTC",
  }).format(date);
  const hijri = new Intl.DateTimeFormat(
    `${localeTag}-u-ca-islamic-umalqura`,
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(date);

  return { gregorian, hijri };
}
