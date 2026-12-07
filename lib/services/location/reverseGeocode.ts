import type { Coordinates } from "@/lib/qibla";

export interface LocalizedPlaceName {
  en: string;
  ar: string;
}

export interface ReverseGeocodeResult {
  name?: LocalizedPlaceName;
  city?: LocalizedPlaceName;
  country?: LocalizedPlaceName;
  coordinates?: Coordinates;
}

interface BigDataCloudResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
  latitude?: number | string;
  longitude?: number | string;
}

const ENDPOINT = "https://api.bigdatacloud.net/data/reverse-geocode-client";
const TIMEOUT_MS = 6_000;
const cache = new Map<string, Promise<ReverseGeocodeResult | null>>();

function cityName(data: BigDataCloudResponse | null): string {
  if (!data) return "";
  return (
    data.city?.trim() ||
    data.locality?.trim() ||
    data.principalSubdivision?.trim() ||
    ""
  );
}

function countryName(data: BigDataCloudResponse | null): string {
  return data?.countryName?.trim() || "";
}

function placeName(
  data: BigDataCloudResponse | null,
  separator: string,
): string {
  if (!data) return "";
  const parts = [data.locality, data.city]
    .map((part) => part?.trim())
    .filter((part): part is string => !!part);
  return [...new Set(parts)].join(separator);
}

function localizedName(
  english: string,
  arabic: string,
): LocalizedPlaceName | undefined {
  if (!english && !arabic) return undefined;
  return {
    en: english || arabic,
    ar: arabic || english,
  };
}

async function fetchPlace(
  coordinates: Coordinates | undefined,
  language: "en" | "ar",
): Promise<BigDataCloudResponse> {
  const url = new URL(ENDPOINT);
  if (coordinates) {
    url.searchParams.set("latitude", String(coordinates.latitude));
    url.searchParams.set("longitude", String(coordinates.longitude));
  }
  url.searchParams.set("localityLanguage", language);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Reverse geocode failed: ${response.status}`);
    }
    return (await response.json()) as BigDataCloudResponse;
  } finally {
    clearTimeout(timer);
  }
}

export function reverseGeocode(
  coordinates?: Coordinates,
): Promise<ReverseGeocodeResult | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  const key = coordinates
    ? `${coordinates.latitude.toFixed(3)},${coordinates.longitude.toFixed(3)}`
    : "ip";
  const cached = cache.get(key);
  if (cached) return cached;

  const request = (async () => {
    const [english, arabic] = await Promise.allSettled([
      fetchPlace(coordinates, "en"),
      fetchPlace(coordinates, "ar"),
    ]);

    const en = english.status === "fulfilled" ? english.value : null;
    const ar = arabic.status === "fulfilled" ? arabic.value : null;
    if (!en && !ar) return null;

    const latitude = coordinates?.latitude ?? Number(en?.latitude ?? ar?.latitude);
    const longitude =
      coordinates?.longitude ?? Number(en?.longitude ?? ar?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    const city = localizedName(cityName(en), cityName(ar));
    const country = localizedName(countryName(en), countryName(ar));
    const name = localizedName(placeName(en, ", "), placeName(ar, "، "));

    return {
      name,
      city,
      country,
      coordinates: { latitude, longitude },
    } satisfies ReverseGeocodeResult;
  })();

  cache.set(key, request);
  void request.then((result) => {
    if (!result) cache.delete(key);
  });
  return request;
}

export function clearReverseGeocodeCache(): void {
  cache.clear();
}
