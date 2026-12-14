import {
  BOTTOM_NAV_MAX,
  BOTTOM_NAV_MIN,
  DEFAULT_BOTTOM_NAV_IDS,
  ENABLED_NAV_DESTINATIONS,
  type NavDestinationId,
} from "@/constants/navigation";
import { STORAGE_KEYS, readJSON, writeJSON } from "@/lib/storage";

const VALID_IDS = new Set<string>(
  ENABLED_NAV_DESTINATIONS.map((destination) => destination.id),
);

/**
 * Normalizes a stored bottom-bar value:
 * - drops unknown and duplicate ids,
 * - keeps Home even if an older/corrupt value omitted it,
 * - caps the list at four,
 * - falls back to the default when fewer than two items remain.
 */
export function sanitizeBottomNav(value: unknown): NavDestinationId[] {
  if (!Array.isArray(value)) return [...DEFAULT_BOTTOM_NAV_IDS];

  const ids: NavDestinationId[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    if (!VALID_IDS.has(item)) continue;

    const id = item as NavDestinationId;
    if (ids.includes(id)) continue;

    ids.push(id);
    if (ids.length === BOTTOM_NAV_MAX) break;
  }

  if (!ids.includes("home")) ids.unshift("home");

  const capped = ids.slice(0, BOTTOM_NAV_MAX);
  return capped.length < BOTTOM_NAV_MIN
    ? [...DEFAULT_BOTTOM_NAV_IDS]
    : capped;
}

export function readBottomNav(): NavDestinationId[] {
  return sanitizeBottomNav(
    readJSON<unknown>(STORAGE_KEYS.bottomNav, DEFAULT_BOTTOM_NAV_IDS),
  );
}

export function writeBottomNav(ids: readonly NavDestinationId[]): void {
  writeJSON(STORAGE_KEYS.bottomNav, sanitizeBottomNav(ids));
}
