import { egyptianGovernorates } from "@/constants/egyptianGovernorates";
import { calculateDistanceBetween, type Coordinates } from "@/lib/qibla";

/**
 * A GPS reading is treated as one of the supported governorates only when it
 * falls within this radius. This is the same threshold the Qibla page uses.
 */
export const NEAREST_GOVERNORATE_MAX_DISTANCE_KM = 75;

export type EgyptianGovernorate = (typeof egyptianGovernorates)[number];

/**
 * Returns the nearest Egyptian governorate to the given coordinates, or null
 * when the closest one is farther than the shared matching radius.
 */
export function findNearestGovernorate(
  coordinates: Coordinates | null | undefined,
): EgyptianGovernorate | null {
  if (!coordinates) return null;

  let nearest: EgyptianGovernorate | null = null;
  let nearestDistanceKm = Number.POSITIVE_INFINITY;

  for (const governorate of egyptianGovernorates) {
    const distanceKm = calculateDistanceBetween(coordinates, {
      latitude: governorate.latitude,
      longitude: governorate.longitude,
    });

    if (distanceKm < nearestDistanceKm) {
      nearestDistanceKm = distanceKm;
      nearest = governorate;
    }
  }

  return nearestDistanceKm <= NEAREST_GOVERNORATE_MAX_DISTANCE_KM ? nearest : null;
}
