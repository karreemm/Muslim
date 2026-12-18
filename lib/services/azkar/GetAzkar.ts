import layoutData from "@/data/azkar/layout.json";
import azkarData from "@/data/azkar/azkar.json";
import { resolveAzkarCategoryId } from "./categoryAliases";

export { resolveAzkarCategoryId } from "./categoryAliases";

export interface LocalizedText {
  ar: string;
  en: string;
}

interface RawAzkarParent {
  id: string;
  title: LocalizedText;
  icon?: string;
  categories: string[];
}

interface RawLayout {
  version: number;
  parents: RawAzkarParent[];
}

interface RawStructuredQuranToken {
  kind?: string;
  code_v2: string;
}

interface RawStructuredQuranPageBlock {
  page: number;
  tokens?: RawStructuredQuranToken[];
  code_v2?: string[];
}

interface RawStructuredQuranRef {
  surah: number;
  ayah: string;
}

interface RawStructuredSegment {
  id: string;
  type: string;
  recite?: boolean;
  ar: string;
  en?: string;
  ayahs?: string[];
  ayahs_en?: string[];
  ref?: RawStructuredQuranRef;
  page?: number;
  page_blocks?: RawStructuredQuranPageBlock[];
  basmala?: boolean;
  repeat?: number;
  repeat_note?: string;
  repeat_note_en?: string;
  when?: string;
  when_note?: string;
  label_en?: string;
}

interface RawStructuredLocalizedText {
  ar?: string;
  en?: string;
}

interface RawStructuredItem {
  id: number;
  count?: number;
  icon?: string;
  description?: RawStructuredLocalizedText | string;
  reference?: RawStructuredLocalizedText | string;
  segments: RawStructuredSegment[];
  count_note?: string;
  footnote_en?: string;
  translation_en?: string;
}

interface RawStructuredCategory {
  title?: RawStructuredLocalizedText;
  icon?: string;
  items: RawStructuredItem[];
}

interface RawStructuredFile {
  categories: Record<string, RawStructuredCategory>;
}

export type AzkarSegmentType =
  | "zekr"
  | "quran"
  | "narration"
  | "hadith"
  | "instruction"
  | "optional"
  | "variant"
  | "note";

export interface AzkarQuranToken {
  kind: "word" | "ayah-end";
  codeV2: string;
}

export interface AzkarQuranPageBlock {
  page: number;
  tokens: AzkarQuranToken[];
}

export interface AzkarSegment {
  id: string;
  type: AzkarSegmentType;
  recite: boolean;
  text: string;
  ar: string;
  en: string;
  ayahs: string[];
  ayahsEn: string[];
  surah?: number;
  ayahStart?: number;
  ayahEnd?: number;
  page?: number;
  pageBlocks?: AzkarQuranPageBlock[];
  basmala: boolean;
  repeat?: number;
  repeatNote: string;
  when?: string;
  whenNote: string;
  labelEn: string;
}

export interface AzkarItem {
  id: number;
  number: number;
  category: string;
  categoryId: string;
  icon: string;
  count: string;
  totalCount: number;
  currentCount: number;
  content: string;
  segments: AzkarSegment[];
  description: string;
  reference: string;
  countNote: string;
  footnoteEn: string;
  translationEn: string;
}

export interface AzkarCategorySummary {
  id: string;
  parentId: string;
  title: LocalizedText;
  icon: string;
  itemCount: number;
}

export interface AzkarParentSummary {
  id: string;
  title: LocalizedText;
  icon: string;
  categoryCount: number;
  itemCount: number;
}

export interface AzkarCategoryInfo extends AzkarCategorySummary {
  items: AzkarItem[];
}

const parents = (layoutData as unknown as RawLayout).parents;
const azkarCategories = (azkarData as unknown as RawStructuredFile).categories;



const categoryParentMap = new Map<string, string>();
for (const parent of parents) {
  for (const categoryId of parent.categories) {
    categoryParentMap.set(String(categoryId), parent.id);
  }
}

function collatorFor(locale: string): Intl.Collator {
  return new Intl.Collator(locale === "ar" ? "ar" : "en", {
    sensitivity: "base",
    numeric: true,
  });
}

function localizedTitle(
  titleAr: string | undefined,
  titleEn: string | undefined,
  _locale: string,
): LocalizedText {
  const ar = titleAr ?? titleEn ?? "";
  const en = titleEn ?? titleAr ?? "";
  return { ar, en };
}

function pickText(locale: string, ar: string | undefined, en: string | undefined) {
  return (locale === "ar" ? ar || en : en || ar) ?? "";
}

function structuredLocalized(value: unknown): { ar?: string; en?: string } {
  if (typeof value === "string") return { ar: value, en: value };
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return {
      ar: typeof record.ar === "string" ? record.ar : undefined,
      en: typeof record.en === "string" ? record.en : undefined,
    };
  }
  return {};
}

export function getAzkarParents(locale: string): AzkarParentSummary[] {
  const collator = collatorFor(locale);
  return parents
    .map((parent) => {
      const categoryIds = parent.categories
        .map(String)
        .filter((id) => Boolean(azkarCategories[id]?.items?.length));
      const itemCount = categoryIds.reduce(
        (total, id) => total + (azkarCategories[id]?.items.length ?? 0),
        0,
      );
      return {
        id: parent.id,
        title: localizedTitle(parent.title.ar, parent.title.en, locale),
        icon: parent.icon ?? "IconSparkles",
        categoryCount: categoryIds.length,
        itemCount,
      };
    })
    .sort((a, b) => collator.compare(a.title[locale === "ar" ? "ar" : "en"], b.title[locale === "ar" ? "ar" : "en"]));
}

export function getAzkarParent(parentId: string): RawAzkarParent | undefined {
  return parents.find((parent) => parent.id === parentId);
}

export function getAzkarCategorySummaries(locale: string): AzkarCategorySummary[] {
  const collator = collatorFor(locale);
  return Object.keys(azkarCategories)
    .filter((id) => (azkarCategories[id]?.items?.length ?? 0) > 0)
    .map((id) => {
      const category = azkarCategories[id];
      return {
        id,
        parentId: categoryParentMap.get(id) ?? "",
        title: localizedTitle(
          normalizeTitle(category?.title?.ar),
          normalizeTitle(category?.title?.en),
          locale,
        ),
        icon: category?.icon ?? "IconSparkles",
        itemCount: category?.items.length ?? 0,
      };
    })
    .sort((a, b) =>
      collator.compare(
        a.title[locale === "ar" ? "ar" : "en"],
        b.title[locale === "ar" ? "ar" : "en"],
      ),
    );
}

function normalizeTitle(value: string | undefined): string | undefined {
  return value?.trim();
}

export function getAzkarCategoriesByParent(
  parentId: string,
  locale: string,
): AzkarCategorySummary[] {
  const parent = parents.find((item) => item.id === parentId);
  if (!parent) return [];
  const order = new Map(parent.categories.map((id, index) => [String(id), index]));
  const collator = collatorFor(locale);
  return Object.keys(azkarCategories)
    .filter(
      (id) => order.has(id) && (azkarCategories[id]?.items?.length ?? 0) > 0,
    )
    .map((id) => {
      const category = azkarCategories[id];
      return {
        id,
        parentId,
        title: localizedTitle(
          normalizeTitle(category?.title?.ar),
          normalizeTitle(category?.title?.en),
          locale,
        ),
        icon: category?.icon ?? parent.icon ?? "IconSparkles",
        itemCount: category?.items.length ?? 0,
      };
    })
    .sort((a, b) =>
      collator.compare(
        a.title[locale === "ar" ? "ar" : "en"],
        b.title[locale === "ar" ? "ar" : "en"],
      ),
    );
}

export function getAzkarCategory(
  categoryId: string,
  locale: string = "ar",
): AzkarCategoryInfo | null {
  const id = resolveAzkarCategoryId(categoryId);
  const azkarCategory = azkarCategories[id];
  if (!azkarCategory || !azkarCategory.items?.length) {
    return null;
  }

  const title = localizedTitle(
    normalizeTitle(azkarCategory.title?.ar),
    normalizeTitle(azkarCategory.title?.en),
    locale,
  );
  const parent = parents.find(
    (item) => item.id === (categoryParentMap.get(id) ?? ""),
  );
  const categoryIcon = azkarCategory.icon ?? parent?.icon ?? "IconSparkles";
  const items = azkarCategory.items
    .map((structuredItem, index) => {
      const rawSegments = structuredItem.segments ?? [];
      if (!rawSegments.length) return null;
      const structuredCount = Number(structuredItem.count ?? 1);
      const count =
        Number.isFinite(structuredCount) && structuredCount > 0
          ? structuredCount
          : 1;
      const segments: AzkarSegment[] = rawSegments.map((segment) => {
          const ayahParts = String(segment.ref?.ayah ?? "")
            .split("-")
            .map((value) => Number(value))
            .filter((value) => Number.isFinite(value));
          const segmentType = segment.type as AzkarSegmentType;
          const ar = segment.ar ?? "";
          const en =
            segment.en ??
            (segment.ayahs_en && segment.ayahs_en.length
              ? segment.ayahs_en.join(" ")
              : "");
          return {
            id: segment.id,
            type: segmentType,
            recite: Boolean(segment.recite),
            text:
              segmentType === "quran"
                ? locale === "ar"
                  ? ar
                  : en
                : locale === "ar"
                  ? ar || en
                  : en,
            ar,
            en,
            ayahs: locale === "ar" ? (segment.ayahs ?? []) : (segment.ayahs_en ?? []),
            ayahsEn: segment.ayahs_en ?? [],
            ...(segment.type === "quran"
              ? {
                  surah: segment.ref?.surah,
                  ayahStart: ayahParts[0],
                  ayahEnd: ayahParts[1] ?? ayahParts[0],
                  page: segment.page,
                  pageBlocks: segment.page_blocks?.map((block) => ({
                    page: block.page,
                    tokens: block.tokens
                      ? block.tokens.map((token) => ({
                          kind:
                            token.kind === "ayah-end"
                              ? ("ayah-end" as const)
                              : ("word" as const),
                          codeV2: token.code_v2,
                        }))
                      : (block.code_v2 ?? []).map((codeV2) => ({
                          kind: "word" as const,
                          codeV2,
                        })),
                  })),
                  basmala: Boolean(segment.basmala),
                }
              : {}),
            basmala: Boolean(segment.basmala),
            repeat: segment.repeat,
            repeatNote:
              locale === "ar"
                ? segment.repeat_note ?? ""
                : segment.repeat_note_en ?? "",
            when: segment.when,
            whenNote: segment.when_note ?? "",
            labelEn: segment.label_en ?? "",
          } satisfies AzkarSegment;
      });

      const structuredDescription = structuredLocalized(structuredItem.description);
      const structuredReference = structuredLocalized(structuredItem.reference);

      return {
        id: structuredItem.id,
        number: structuredItem.id || index + 1,
        category: id,
        categoryId: id,
        icon: structuredItem.icon ?? categoryIcon,
        count: String(count),
        totalCount: count,
        currentCount: 0,
        content: segments.map((segment) => segment.text).filter(Boolean).join(" "),
        segments,
        description: pickText(locale, structuredDescription.ar, structuredDescription.en),
        reference: pickText(locale, structuredReference.ar, structuredReference.en),
        countNote: structuredItem.count_note ?? "",
        footnoteEn: structuredItem.footnote_en ?? "",
        translationEn: structuredItem.translation_en ?? "",
      } satisfies AzkarItem;
    })
    .filter((item): item is AzkarItem => item !== null);

  return {
    id,
    parentId: categoryParentMap.get(id) ?? "",
    title,
    icon: categoryIcon,
    itemCount: items.length,
    items,
  };
}

export function getAzkarCategorySummary(
  categoryId: string,
  locale: string = "ar",
): AzkarCategorySummary | null {
  const category = getAzkarCategory(categoryId, locale);
  if (!category) return null;
  return {
    id: category.id,
    parentId: category.parentId,
    title: category.title,
    icon: category.icon,
    itemCount: category.itemCount,
  };
}

export function getAzkarCategoryTitleSync(
  categoryId: string,
  locale: string = "ar",
): string {
  const summary = getAzkarCategorySummary(categoryId, locale);
  if (!summary) return resolveAzkarCategoryId(categoryId);
  return summary.title[locale === "ar" ? "ar" : "en"];
}

export function getAzkarCategoryCountSync(
  categoryId: string,
  _locale: string = "ar",
): number {
  const id = resolveAzkarCategoryId(categoryId);
  return azkarCategories[id]?.items.length ?? 0;
}

export function getAzkarByCategorySync(
  categoryId: string,
  locale: string = "ar",
): AzkarItem[] | null {
  return getAzkarCategory(categoryId, locale)?.items ?? null;
}

export function getAzkarItemSync(
  categoryId: string,
  itemNumber: number,
  locale: string = "ar",
): AzkarItem | null {
  const items = getAzkarByCategorySync(categoryId, locale);
  if (!items) return null;
  return (
    items.find((item) => item.id === itemNumber || item.number === itemNumber) ??
    items[itemNumber - 1] ??
    null
  );
}

export function getAzkarItemsSync(
  categoryId: string,
  startNumber: number,
  count: number = 5,
  locale: string = "ar",
): AzkarItem[] | null {
  const items = getAzkarByCategorySync(categoryId, locale);
  if (!items) return null;
  if (startNumber < 1 || startNumber > items.length) return null;
  const end = Math.min(startNumber + count - 1, items.length);
  return items.slice(startNumber - 1, end);
}

export const fetchAzkarByCategory = async (
  categoryId: string,
  locale: string = "ar",
): Promise<AzkarItem[] | null> => getAzkarByCategorySync(categoryId, locale);

export const fetchAzkarCategoryCount = async (
  categoryId: string,
  locale: string = "ar",
): Promise<number> => getAzkarCategoryCountSync(categoryId, locale);

export const fetchAzkarItem = async (
  categoryId: string,
  itemNumber: number,
  locale: string = "ar",
): Promise<AzkarItem | null> =>
  getAzkarItemSync(categoryId, itemNumber, locale);

export const fetchAzkarItems = async (
  categoryId: string,
  startNumber: number,
  count: number = 5,
  locale: string = "ar",
): Promise<AzkarItem[] | null> =>
  getAzkarItemsSync(categoryId, startNumber, count, locale);
