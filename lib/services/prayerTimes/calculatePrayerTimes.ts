export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface PrayerCalculationInput {
  /** Local calendar date in DD-MM-YYYY format. */
  date: string;
  latitude: number;
  longitude: number;
  /** IANA time zone of the target location, e.g. Africa/Cairo. */
  timeZone: string;
  fajrAngle?: number;
  ishaAngle?: number;
  asrFactor?: number;
}

const DEG = Math.PI / 180;
const DEFAULT_FAJR_ANGLE = 19.5;
const DEFAULT_ISHA_ANGLE = 17.5;
const DEFAULT_ASR_FACTOR = 1;
const SUNRISE_SUNSET_ANGLE = 0.833;

function dsin(degrees: number): number {
  return Math.sin(degrees * DEG);
}

function dcos(degrees: number): number {
  return Math.cos(degrees * DEG);
}

function dtan(degrees: number): number {
  return Math.tan(degrees * DEG);
}

function darcsin(value: number): number {
  return Math.asin(value) / DEG;
}

function darccos(value: number): number {
  return Math.acos(value) / DEG;
}

function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) / DEG;
}

function darccot(x: number): number {
  return Math.atan(1 / x) / DEG;
}

function fix(value: number, range: number): number {
  const result = value - range * Math.floor(value / range);
  return result < 0 ? result + range : result;
}

function fixAngle(angle: number): number {
  return fix(angle, 360);
}

function fixHour(hour: number): number {
  return fix(hour, 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
}

function sunPosition(jd: number): { declination: number; equation: number } {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * d;
  const ra = darctan2(dcos(e) * dsin(l), dcos(l)) / 15;
  const equation = q / 15 - fixHour(ra);
  const declination = darcsin(dsin(e) * dsin(l));
  return { declination, equation };
}

function midDay(jDate: number, time: number): number {
  const equation = sunPosition(jDate + time).equation;
  return fixHour(12 - equation);
}

function sunAngleTime(
  angle: number,
  time: number,
  direction: "ccw" | "cw",
  jDate: number,
  latitude: number,
): number {
  const declination = sunPosition(jDate + time).declination;
  const noon = midDay(jDate, time);
  const value =
    (-dsin(angle) - dsin(declination) * dsin(latitude)) /
    (dcos(declination) * dcos(latitude));

  if (!Number.isFinite(value) || value < -1 || value > 1) return Number.NaN;
  const t = (1 / 15) * darccos(value);
  return noon + (direction === "ccw" ? -t : t);
}

function asrTime(
  factor: number,
  time: number,
  jDate: number,
  latitude: number,
): number {
  const declination = sunPosition(jDate + time).declination;
  const angle = -darccot(factor + dtan(Math.abs(latitude - declination)));
  return sunAngleTime(angle, time, "cw", jDate, latitude);
}

function getTimeZoneOffsetMinutes(timeZone: string, date: Date): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const getPart = (type: Intl.DateTimeFormatPartTypes) => {
      const part = parts.find((item) => item.type === type);
      return part ? Number(part.value) : 0;
    };
    const asUtc = Date.UTC(
      getPart("year"),
      getPart("month") - 1,
      getPart("day"),
      getPart("hour"),
      getPart("minute"),
      getPart("second"),
    );
    return Math.round((asUtc - date.getTime()) / 60_000);
  } catch {
    return 0;
  }
}

function parseDateKey(date: string): { year: number; month: number; day: number } {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(date);
  if (!match) throw new Error(`Invalid date key: ${date}`);
  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date key: ${date}`);
  }
  return { year, month, day };
}

function formatTime(hours: number): string {
  if (!Number.isFinite(hours)) return "--:--";
  const rounded = fixHour(hours + 0.5 / 60);
  const hour = Math.floor(rounded);
  const minute = Math.floor((rounded - hour) * 60);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function calculatePrayerTimes({
  date,
  latitude,
  longitude,
  timeZone,
  fajrAngle = DEFAULT_FAJR_ANGLE,
  ishaAngle = DEFAULT_ISHA_ANGLE,
  asrFactor = DEFAULT_ASR_FACTOR,
}: PrayerCalculationInput): PrayerTimings {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid coordinates");
  }

  const { year, month, day } = parseDateKey(date);
  const jDate = julianDate(year, month, day) - longitude / (15 * 24);
  const offsetHours =
    getTimeZoneOffsetMinutes(
      timeZone,
      new Date(Date.UTC(year, month - 1, day, 12, 0, 0)),
    ) / 60;

  const raw = {
    Fajr: sunAngleTime(fajrAngle, 5 / 24, "ccw", jDate, latitude),
    Sunrise: sunAngleTime(SUNRISE_SUNSET_ANGLE, 6 / 24, "ccw", jDate, latitude),
    Dhuhr: midDay(jDate, 12 / 24),
    Asr: asrTime(asrFactor, 13 / 24, jDate, latitude),
    Maghrib: sunAngleTime(SUNRISE_SUNSET_ANGLE, 18 / 24, "cw", jDate, latitude),
    Isha: sunAngleTime(ishaAngle, 18 / 24, "cw", jDate, latitude),
  };

  const adjustment = offsetHours - longitude / 15;
  return {
    Fajr: formatTime(raw.Fajr + adjustment),
    Sunrise: formatTime(raw.Sunrise + adjustment),
    Dhuhr: formatTime(raw.Dhuhr + adjustment),
    Asr: formatTime(raw.Asr + adjustment),
    Maghrib: formatTime(raw.Maghrib + adjustment),
    Isha: formatTime(raw.Isha + adjustment),
  };
}

/** Returns today's date in the target location's time zone as DD-MM-YYYY. */
export function getDateKeyInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(now);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";
    const day = getPart("day");
    const month = getPart("month");
    const year = getPart("year");
    if (day && month && year) return `${day}-${month}-${year}`;
  } catch {
    // Fall back to the local calendar key below.
  }
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${day}-${month}-${now.getFullYear()}`;
}

export function addDaysToDateKey(date: string, days: number): string {
  const { year, month, day } = parseDateKey(date);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  const nextDay = String(next.getUTCDate()).padStart(2, "0");
  const nextMonth = String(next.getUTCMonth() + 1).padStart(2, "0");
  return `${nextDay}-${nextMonth}-${next.getUTCFullYear()}`;
}
