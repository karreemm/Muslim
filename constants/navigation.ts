import {
  IconBookmarkFilled,
  IconClock,
  IconCompass,
  IconHeadphones,
  IconHeartFilled,
  IconHome,
  IconLayoutGrid,
  IconMicrophone,
  IconPhoto,
  IconRadio,
  IconSearch,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { AllahIcon } from "@/components/icons/AllahIcon";
import { MicCheckIcon } from "@/components/icons/MicCheckIcon";
import { RECITATION_ENABLED } from "@/lib/recitation/constants";

import IconQuranStand from "@/components/icons/IconQuranStand";
import { DuaNavIcon } from "@/components/icons/DuaIcon";
import { SalawatNavIcon } from "@/components/icons/SalawatIcon";
import {
  CreateSadaqahIcon,
  MySadaqatIcon,
} from "@/components/icons/SadaqahIcons";
import { SebhaNavIcon } from "@/components/icons/SebhaIcon";
import { KhatmaIcon } from "@/components/icons/KhatmaIcon";
import { TafseerIcon } from "@/components/icons/TafseerIcon";
import { MyTafseerIcon } from "@/components/icons/MyTafseerIcon";

export type NavDestinationId =
  | "home"
  | "read"
  | "read-tafsir"
  | "recitation"
  | "names-of-allah"
  | "listen"
  | "radio"
  | "prayer"
  | "adhkar"
  | "hadith"
  | "qibla"
  | "search"
  | "ayah-image"
  | "tasbih"
  | "sadaqa"
  | "khatmat"
  | "my-tafsir"
  | "recitation-history"
  | "bookmarks"
  | "favorites"
  | "my-sadaqat";

export type NavGroupId = "quran" | "worship" | "tools" | "saved";

export type NavDestination = {
  id: NavDestinationId;
  href: string;
  icon: TablerIcon;
  /** Full label used in menus and the More grid. */
  labelKey: string;
  /** Shorter label used only in the bottom bar. */
  shortLabelKey?: string;
  descriptionKey: string;
  group: NavGroupId;
  /** Removable from the bottom bar. `more` is never in the list. */
  removable: boolean;
  /** Only the root route counts as active. */
  exact?: boolean;
  /** Span the full width of a two-column nav menu. */
  fullWidth?: boolean;
};

export const NAV_GROUP_ORDER: readonly NavGroupId[] = [
  "quran",
  "worship",
  "tools",
  "saved",
];

export const NAV_GROUP_LABEL_KEYS: Record<NavGroupId, string> = {
  quran: "navbar.groups.quran",
  worship: "navbar.groups.worship",
  tools: "navbar.tools",
  saved: "navbar.mySaved",
};

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  {
    id: "home",
    href: "/",
    icon: IconHome,
    labelKey: "navbar.home",
    descriptionKey: "navbar.descriptions.home",
    group: "quran",
    removable: false,
    exact: true,
  },
  {
    id: "read",
    href: "/read-quran",
    icon: IconQuranStand,
    labelKey: "navbar.readQuran",
    shortLabelKey: "navbar.read",
    descriptionKey: "navbar.descriptions.readQuran",
    group: "quran",
    removable: true,
  },
  {
    id: "read-tafsir",
    href: "/read-tafsir",
    icon: TafseerIcon as unknown as TablerIcon,
    labelKey: "navbar.tafsir",
    descriptionKey: "navbar.descriptions.tafsir",
    group: "quran",
    removable: true,
  },
  {
    id: "recitation",
    href: "/recitation",
    icon: IconMicrophone,
    labelKey: "navbar.recitation",
    shortLabelKey: "navbar.recite",
    descriptionKey: "navbar.descriptions.recitation",
    group: "quran",
    removable: true,
    fullWidth: true,
    exact: true,
  },
  {
    id: "names-of-allah",
    href: "/names-of-allah",
    icon: AllahIcon as unknown as TablerIcon,
    labelKey: "navbar.namesOfAllah",
    shortLabelKey: "navbar.namesOfAllahShort",
    descriptionKey: "navbar.descriptions.namesOfAllah",
    group: "quran",
    removable: true,
  },
  {
    id: "listen",
    href: "/listen-quran",
    icon: IconHeadphones,
    labelKey: "navbar.listenQuran",
    shortLabelKey: "navbar.listen",
    descriptionKey: "navbar.descriptions.listenQuran",
    group: "quran",
    removable: true,
  },
  {
    id: "radio",
    href: "/radios",
    icon: IconRadio,
    labelKey: "navbar.radios",
    descriptionKey: "navbar.descriptions.radios",
    group: "quran",
    removable: true,
  },
  {
    id: "prayer",
    href: "/prayer-times",
    icon: IconClock,
    labelKey: "navbar.prayerTimes",
    shortLabelKey: "navbar.shortPrayer",
    descriptionKey: "navbar.descriptions.prayerTimes",
    group: "worship",
    removable: true,
  },
  {
    id: "adhkar",
    href: "/azkar",
    icon: DuaNavIcon,
    labelKey: "navbar.azkar",
    descriptionKey: "navbar.descriptions.azkar",
    group: "worship",
    removable: true,
  },
  {
    id: "hadith",
    href: "/read-hadith",
    icon: SalawatNavIcon,
    labelKey: "navbar.hadith",
    descriptionKey: "navbar.descriptions.hadith",
    group: "worship",
    removable: true,
  },
  {
    id: "qibla",
    href: "/qibla",
    icon: IconCompass,
    labelKey: "navbar.qibla",
    descriptionKey: "navbar.descriptions.qibla",
    group: "tools",
    removable: true,
  },
  {
    id: "search",
    href: "/search-ayah",
    icon: IconSearch,
    labelKey: "navbar.searchAyah",
    descriptionKey: "navbar.descriptions.searchAyah",
    group: "tools",
    removable: true,
  },
  {
    id: "ayah-image",
    href: "/generate-ayah-image",
    icon: IconPhoto,
    labelKey: "navbar.generateAyahImage",
    descriptionKey: "navbar.descriptions.generateAyahImage",
    group: "tools",
    removable: true,
  },
  {
    id: "tasbih",
    href: "/tasbeeh",
    icon: SebhaNavIcon,
    labelKey: "navbar.tasbeeh",
    descriptionKey: "navbar.descriptions.tasbeeh",
    group: "tools",
    removable: true,
  },
  {
    id: "sadaqa",
    href: "/sadaqa-garya",
    icon: CreateSadaqahIcon,
    labelKey: "navbar.sadaqaGarya",
    descriptionKey: "navbar.descriptions.sadaqaGarya",
    group: "tools",
    removable: true,
  },
  {
    id: "khatmat",
    href: "/khatmat",
    icon: KhatmaIcon as unknown as TablerIcon,
    labelKey: "navbar.myKhatmat",
    descriptionKey: "navbar.descriptions.myKhatmat",
    group: "saved",
    removable: true,
  },
  {
    id: "my-tafsir",
    href: "/my-tafsir",
    icon: MyTafseerIcon as unknown as TablerIcon,
    labelKey: "navbar.myTafsir",
    descriptionKey: "navbar.descriptions.myTafsir",
    group: "saved",
    removable: true,
  },
  {
    id: "recitation-history",
    href: "/recitation/history",
    icon: MicCheckIcon as unknown as TablerIcon,
    labelKey: "navbar.recitationHistory",
    shortLabelKey: "navbar.recitationHistoryShort",
    descriptionKey: "navbar.descriptions.recitationHistory",
    group: "saved",
    removable: true,
  },
  {
    id: "bookmarks",
    href: "/saved-ayahs",
    icon: IconBookmarkFilled,
    labelKey: "navbar.savedAyahs",
    descriptionKey: "navbar.descriptions.savedAyahs",
    group: "saved",
    removable: true,
  },
  {
    id: "favorites",
    href: "/favourites",
    icon: IconHeartFilled,
    labelKey: "navbar.favourites",
    descriptionKey: "navbar.descriptions.favourites",
    group: "saved",
    removable: true,
  },
  {
    id: "my-sadaqat",
    href: "/sadaqat",
    icon: MySadaqatIcon,
    labelKey: "navbar.yourSadaqat",
    descriptionKey: "navbar.descriptions.yourSadaqat",
    group: "saved",
    removable: true,
  },
] as const;

export const NAV_DESTINATION_MAP: Record<NavDestinationId, NavDestination> =
  Object.fromEntries(
    NAV_DESTINATIONS.map((destination) => [destination.id, destination]),
  ) as Record<NavDestinationId, NavDestination>;

export const NAV_DESTINATION_IDS = NAV_DESTINATIONS.map(
  (destination) => destination.id,
);

/** Destinations that are available under the current feature flags. */
export function isDestinationEnabled(destination: NavDestination): boolean {
  if (destination.id === "recitation-history") return RECITATION_ENABLED;
  return destination.id !== "recitation" || RECITATION_ENABLED;
}

export const ENABLED_NAV_DESTINATIONS =
  NAV_DESTINATIONS.filter(isDestinationEnabled);

export const MORE_DESTINATION = {
  id: "more",
  href: "/more",
  icon: IconLayoutGrid,
  labelKey: "navbar.more",
} as const;

export const DEFAULT_BOTTOM_NAV_IDS: readonly NavDestinationId[] = [
  "home",
  "read",
  "listen",
  "prayer",
];

export const BOTTOM_NAV_MIN = 2;
export const BOTTOM_NAV_MAX = 4;

export function getDestination(id: string): NavDestination | undefined {
  return NAV_DESTINATION_MAP[id as NavDestinationId];
}

export function isDestinationActive(
  destination: NavDestination | NavDestinationId,
  pathname: string,
): boolean {
  const resolved =
    typeof destination === "string" ? getDestination(destination) : destination;

  if (!resolved) return false;
  if (resolved.href === "/") return pathname === "/";
  if (resolved.exact) return pathname === resolved.href;

  return pathname === resolved.href || pathname.startsWith(`${resolved.href}/`);
}
