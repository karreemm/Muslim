import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";
import { isValidCoordinates } from "@/lib/qibla";
import type { LocalizedPlaceName } from "@/lib/services/location/reverseGeocode";
import type { PrayerTimings } from "./GetPrayerTimes";

export interface Governorate {
  en: string;
  ar: string;
}

export const DEFAULT_GOVERNORATE: Governorate = {
  en: "Cairo",
  ar: "القاهرة",
};

export type PrayerLocationPreference =
  | {
      mode: "gps";
      latitude: number;
      longitude: number;
      accuracy?: number | null;
      name?: LocalizedPlaceName;
      city?: LocalizedPlaceName;
      country?: LocalizedPlaceName;
      savedAt: number;
    }
  | {
      mode: "governorate";
      governorate: Governorate;
      savedAt: number;
    };

interface CachedPrayerTimingsEntry {
  timings: PrayerTimings;
  savedAt: number;
}

type PrayerTimingsCache = Record<string, CachedPrayerTimingsEntry>;

const MAX_CACHED_LOCATIONS = 8;

function isPlaceName(value: unknown): value is LocalizedPlaceName {
  if (!value || typeof value !== "object") return false;
  const place = value as Partial<LocalizedPlaceName>;
  return typeof place.en === "string" && typeof place.ar === "string";
}

function isGovernorate(value: unknown): value is Governorate {
  return isPlaceName(value);
}

export function readPrayerLocationPreference(): PrayerLocationPreference | null {
  const raw = readJSON<unknown>(STORAGE_KEYS.prayerLocation, null);
  if (!raw || typeof raw !== "object") return null;

  const data = raw as Record<string, unknown>;

  if (data.mode === "governorate") {
    if (!isGovernorate(data.governorate)) return null;
    return {
      mode: "governorate",
      governorate: data.governorate,
      savedAt: typeof data.savedAt === "number" ? data.savedAt : 0,
    };
  }

  if (data.mode === "gps") {
    const latitude = Number(data.latitude);
    const longitude = Number(data.longitude);
    if (!isValidCoordinates({ latitude, longitude })) return null;

    return {
      mode: "gps",
      latitude,
      longitude,
      accuracy:
        typeof data.accuracy === "number" && Number.isFinite(data.accuracy)
          ? data.accuracy
          : null,
      ...(isPlaceName(data.name) ? { name: data.name } : {}),
      ...(isPlaceName(data.city) ? { city: data.city } : {}),
      ...(isPlaceName(data.country) ? { country: data.country } : {}),
      savedAt: typeof data.savedAt === "number" ? data.savedAt : 0,
    };
  }

  return null;
}

export function writePrayerLocationPreference(
  preference: PrayerLocationPreference,
): void {
  writeJSON(STORAGE_KEYS.prayerLocation, preference);
}

function readTimingsCache(): PrayerTimingsCache {
  const raw = readJSON<unknown>(STORAGE_KEYS.prayerTimesCache, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as PrayerTimingsCache;
}

export function getCachedPrayerTimings(key: string): PrayerTimings | null {
  const cache = readTimingsCache();
  const entry = cache[key];
  if (!entry || typeof entry !== "object" || !entry.timings) return null;
  const timings = entry.timings;
  if (
    typeof timings.Fajr !== "string" ||
    typeof timings.Sunrise !== "string" ||
    typeof timings.Dhuhr !== "string" ||
    typeof timings.Asr !== "string" ||
    typeof timings.Maghrib !== "string" ||
    typeof timings.Isha !== "string"
  ) {
    return null;
  }
  return timings;
}

export function setCachedPrayerTimings(
  key: string,
  timings: PrayerTimings,
): void {
  const cache = readTimingsCache();
  cache[key] = { timings, savedAt: Date.now() };

  const entries = Object.entries(cache).sort(
    (a, b) => (b[1]?.savedAt ?? 0) - (a[1]?.savedAt ?? 0),
  );
  const pruned: PrayerTimingsCache = {};
  for (const [entryKey, entry] of entries.slice(0, MAX_CACHED_LOCATIONS)) {
    pruned[entryKey] = entry;
  }
  writeJSON(STORAGE_KEYS.prayerTimesCache, pruned);
}
