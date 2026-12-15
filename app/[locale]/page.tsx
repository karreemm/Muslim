import HomeSection from "./(pages)/home/Home";
import {
  formatGregorianDate,
  formatHijriDate,
  formatLocalDateKey,
} from "@/lib/dateFormatting";

export default function Home() {
  const date = formatLocalDateKey();
  const formattedDates = {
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
    <HomeSection initialDate={date} initialFormattedDates={formattedDates} />
  );
}
