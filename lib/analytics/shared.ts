export const ANALYTICS_EVENT_NAMES = [
  "page_view",
  "pwa_install",
  "pwa_launch",
  "quran_audio_play",
  "quran_audio_downloaded",
  "listen_quran_play",
  "listen_quran_downloaded",
  "radio_play",
  "search_performed",
  "ayah_image_generated",
  "recitation_model_downloaded",
  "recitation_model_download_failed",
  "recitation_session_started",
  "recitation_session_completed",
  "tasbeeh_goal_reached",
  "zekr_completed",
  "ayah_saved",
  "tafsir_ayah_saved",
  "sadaqa_created",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export const ANALYTICS_FEATURES = [
  { key: "home", label: "Home" },
  { key: "quran", label: "Read Quran" },
  { key: "read-tafsir", label: "Tafsir" },
  { key: "my-tafsir", label: "My Tafsir" },
  { key: "listen-quran", label: "Listen Quran" },
  { key: "hadith", label: "Read Hadith" },
  { key: "azkar", label: "Azkar" },
  { key: "radios", label: "Radios" },
  { key: "tasbeeh", label: "Tasbeeh" },
  { key: "search-ayah", label: "Search Ayah" },
  { key: "generate-ayah-image", label: "Ayah Image" },
  { key: "names-of-allah", label: "Names of Allah" },
  { key: "prayer-times", label: "Prayer Times" },
  { key: "qibla", label: "Qibla" },
  { key: "recitation", label: "Recitation" },
  { key: "sadaqa-garya", label: "Sadaqa Garya" },
  { key: "sadaqat", label: "Sadaqat" },
  { key: "saved-ayahs", label: "Saved Ayahs" },
  { key: "favourites", label: "Favourites" },
  { key: "khatmat", label: "Khatmat" },
  { key: "more", label: "More" },
  { key: "app", label: "Installed App" },
  { key: "other", label: "Other" },
] as const;

export type AnalyticsFeatureKey = (typeof ANALYTICS_FEATURES)[number]["key"];

const FEATURE_KEYS = new Set<string>(ANALYTICS_FEATURES.map((feature) => feature.key));

const FEATURE_LABELS = Object.fromEntries(
  ANALYTICS_FEATURES.map((feature) => [feature.key, feature.label]),
) as Record<AnalyticsFeatureKey, string>;

const PATH_FEATURE_MAP: Record<string, AnalyticsFeatureKey> = {
  "": "home",
  "read-quran": "quran",
  "read-tafsir": "read-tafsir",
  "my-tafsir": "my-tafsir",
  "listen-quran": "listen-quran",
  "read-hadith": "hadith",
  azkar: "azkar",
  radios: "radios",
  tasbeeh: "tasbeeh",
  "search-ayah": "search-ayah",
  "generate-ayah-image": "generate-ayah-image",
  "names-of-allah": "names-of-allah",
  "prayer-times": "prayer-times",
  qibla: "qibla",
  recitation: "recitation",
  "sadaqa-garya": "sadaqa-garya",
  sadaqat: "sadaqat",
  "saved-ayahs": "saved-ayahs",
  favourites: "favourites",
  khatmat: "khatmat",
  more: "more",
  insights: "other",
};

const EVENT_FEATURE_OVERRIDES: Partial<Record<AnalyticsEventName, AnalyticsFeatureKey>> = {
  pwa_install: "app",
  pwa_launch: "app",
  quran_audio_play: "quran",
  quran_audio_downloaded: "quran",
  listen_quran_play: "listen-quran",
  listen_quran_downloaded: "listen-quran",
  radio_play: "radios",
  search_performed: "search-ayah",
  ayah_image_generated: "generate-ayah-image",
  recitation_model_downloaded: "recitation",
  recitation_model_download_failed: "recitation",
  recitation_session_started: "recitation",
  recitation_session_completed: "recitation",
  tasbeeh_goal_reached: "tasbeeh",
  zekr_completed: "azkar",
  ayah_saved: "saved-ayahs",
  tafsir_ayah_saved: "read-tafsir",
  sadaqa_created: "sadaqa-garya",
};

export type AnalyticsLocale = "ar" | "en";

export type AnalyticsPathInfo = {
  locale: AnalyticsLocale | null;
  path: string;
};

export function normalizeAnalyticsPath(raw: string): AnalyticsPathInfo {
  let pathname = (raw || "/").split(/[?#]/, 1)[0] || "/";
  let locale: AnalyticsLocale | null = null;

  const localeMatch = pathname.match(/^\/(ar|en)(?=\/|$)/);
  if (localeMatch) {
    locale = localeMatch[1] as AnalyticsLocale;
    pathname = pathname.slice(localeMatch[0].length) || "/";
  }

  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");

  const segments = pathname.split("/").filter(Boolean);
  let normalized: string[] = segments;

  if (segments[0] === "read-quran" && (segments[1] === "surah" || segments[1] === "juz")) {
    normalized = ["read-quran", segments[1], "[n]"];
  } else if (segments[0] === "read-quran" && segments[1] === "khatma" && segments[2]) {
    normalized = ["read-quran", "khatma", "[id]"];
  } else if (segments[0] === "read-tafsir") {
    normalized = ["read-tafsir"];
    if (segments[1] === "book" && segments[2]) {
      normalized.push("book", "[slug]");
      if (segments[3] === "surah" && segments[4]) {
        normalized.push("surah", "[n]");
      }
    }
  } else if (segments[0] === "my-tafsir") {
    normalized = ["my-tafsir"];
  } else if (segments[0] === "listen-quran" && segments[1] === "reciter") {
    normalized = ["listen-quran", "reciter"];
    if (segments[2]) normalized.push("[id]");
    if (segments[3]) normalized.push("[surah]");
  } else if (segments[0] === "read-hadith" && segments[1] === "book") {
    normalized = ["read-hadith", "book"];
    if (segments[2]) normalized.push("[slug]");
    if (segments[3] === "chapter" && segments[4]) {
      normalized.push("chapter", "[n]");
    }
  } else if (segments[0] === "azkar" && (segments[1] === "category" || segments[1] === "parent")) {
    normalized = ["azkar", segments[1]];
    if (segments[2]) normalized.push("[id]");
    if (segments[3] === "category" && segments[4]) {
      normalized.push("category", "[id]");
    }
  } else if (segments[0] === "sadaqa-garya" && segments[1]) {
    normalized = ["sadaqa-garya", "[slug]"];
  } else {
    normalized = segments.map((segment) => (/^\d+$/.test(segment) ? "[n]" : segment));
  }

  return {
    locale,
    path: normalized.length ? `/${normalized.join("/")}` : "/",
  };
}

export function featureFromPath(path: string): AnalyticsFeatureKey {
  const root = path.split("/").filter(Boolean)[0] ?? "";
  return PATH_FEATURE_MAP[root] ?? "other";
}

export function featureForEvent(
  eventName: AnalyticsEventName,
  normalizedPath: string,
): AnalyticsFeatureKey {
  return EVENT_FEATURE_OVERRIDES[eventName] ?? featureFromPath(normalizedPath);
}

export function isAnalyticsFeatureKey(value: string): value is AnalyticsFeatureKey {
  return FEATURE_KEYS.has(value);
}

const EVENT_LABELS: Record<AnalyticsEventName, string> = {
  page_view: "Page views",
  pwa_install: "App installs",
  pwa_launch: "App launches",
  quran_audio_play: "Quran audio plays",
  quran_audio_downloaded: "Quran audio downloads",
  listen_quran_play: "Listen Quran plays",
  listen_quran_downloaded: "Listen Quran downloads",
  radio_play: "Radio plays",
  search_performed: "Searches",
  ayah_image_generated: "Ayah images generated",
  recitation_model_downloaded: "Recitation model downloads",
  recitation_model_download_failed: "Recitation model download failures",
  recitation_session_started: "Recitation sessions started",
  recitation_session_completed: "Recitation sessions completed",
  tasbeeh_goal_reached: "Tasbeeh goals reached",
  zekr_completed: "Azkar zekr completions",
  ayah_saved: "Ayahs saved",
  tafsir_ayah_saved: "Tafsir ayahs saved",
  sadaqa_created: "Sadaqa pages created",
};

export function analyticsEventLabel(name: string): string {
  return EVENT_LABELS[name as AnalyticsEventName] ?? name;
}

export function featureLabel(key: string): string {
  return FEATURE_LABELS[key as AnalyticsFeatureKey] ?? key;
}

export function isExcludedAnalyticsPath(pathname: string): boolean {
  const { path } = normalizeAnalyticsPath(pathname);
  return path === "/insights" || path.startsWith("/insights/");
}

export type AnalyticsMetadataValue = string | number | boolean;
export type AnalyticsMetadata = Record<string, AnalyticsMetadataValue>;

const METADATA_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;

export function sanitizeAnalyticsMetadata(input: unknown): AnalyticsMetadata {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};

  const output: AnalyticsMetadata = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (Object.keys(output).length >= 8) break;
    if (!METADATA_KEY_PATTERN.test(key)) continue;

    if (typeof value === "boolean") {
      output[key] = value;
    } else if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      Math.abs(value) <= 1_000_000_000
    ) {
      output[key] = value;
    } else if (typeof value === "string") {
      const trimmed = value.trim().slice(0, 120);
      if (trimmed) output[key] = trimmed;
    }
  }

  return output;
}

export const INSIGHTS_RANGES = [
  { key: "7d", days: 7, label: "Last 7 days" },
  { key: "30d", days: 30, label: "Last 30 days" },
  { key: "90d", days: 90, label: "Last 90 days" },
  { key: "all", days: 0, label: "All time" },
] as const;

export type InsightsRangeKey = (typeof INSIGHTS_RANGES)[number]["key"];

export function resolveInsightsRange(value: string | string[] | undefined): (typeof INSIGHTS_RANGES)[number] {
  const key = Array.isArray(value) ? value[0] : value;
  return INSIGHTS_RANGES.find((range) => range.key === key) ?? INSIGHTS_RANGES[1];
}

export type AnalyticsDeviceType = "mobile" | "tablet" | "desktop";

export function analyticsFeatureCatalog(): Array<{ key: string; label: string }> {
  return ANALYTICS_FEATURES.map((feature) => ({ ...feature }));
}
