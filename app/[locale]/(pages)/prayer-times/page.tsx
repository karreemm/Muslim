import { formatGregorianDate, formatHijriDate } from "@/lib/dateFormatting";
import PrayerTimes from "./PrayTimes";

export const revalidate = 3600;

export default async function App() {
  const now = new Date();
  const date = `${String(now.getDate()).padStart(2, "0")}-${String(
    now.getMonth() + 1,
  ).padStart(2, "0")}-${now.getFullYear()}`;

  const initialFormattedDates = {
    gregorian: {
      en: formatGregorianDate(date, "en"),
      ar: formatGregorianDate(date, "ar"),
    },
    hijri: {
      en: formatHijriDate(date, "en"),
      ar: formatHijriDate(date, "ar"),
    },
  };

  return (
    <PrayerTimes
      initialDate={date}
      initialFormattedDates={initialFormattedDates}
    />
  );
}
