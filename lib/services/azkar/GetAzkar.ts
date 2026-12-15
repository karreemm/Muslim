import arData from "@/data/azkar/ar.json";
import enData from "@/data/azkar/en.json";
import layoutData from "@/data/azkar/layout.json";
import { resolveAzkarCategoryId } from "./categoryAliases";

export { resolveAzkarCategoryId } from "./categoryAliases";

export interface LocalizedText {
  ar: string;
  en: string;
}

interface RawAzkarItem {
  id: number;
  content: string;
  count: number;
  icon?: string;
  description?: string;
  reference?: string;
}

interface RawAzkarCategory {
  title: string;
  icon?: string;
  items: RawAzkarItem[];
}

interface RawAzkarFile {
  categories: Record<string, RawAzkarCategory>;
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
  description: string;
  reference: string;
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

const arCategories = (arData as unknown as RawAzkarFile).categories;
const enCategories = (enData as unknown as RawAzkarFile).categories;
const parents = (layoutData as unknown as RawLayout).parents;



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

export function getAzkarParents(locale: string): AzkarParentSummary[] {
  const collator = collatorFor(locale);
  return parents
    .map((parent) => {
      const categoryIds = parent.categories
        .map(String)
        .filter((id) => Boolean(arCategories[id]));
      const itemCount = categoryIds.reduce(
        (total, id) => total + (arCategories[id]?.items.length ?? 0),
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
  return Object.keys(arCategories)
    .map((id) => {
      const arCategory = arCategories[id];
      const enCategory = enCategories[id];
      const title = localizedTitle(normalizeTitle(arCategory?.title), normalizeTitle(enCategory?.title), locale);
      return {
        id,
        parentId: categoryParentMap.get(id) ?? "",
        title,
        icon: arCategory?.icon ?? enCategory?.icon ?? "IconSparkles",
        itemCount: arCategory?.items.length ?? 0,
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
  return Object.keys(arCategories)
    .filter((id) => order.has(id))
    .map((id) => {
      const arCategory = arCategories[id];
      const enCategory = enCategories[id];
      return {
        id,
        parentId,
        title: localizedTitle(
          normalizeTitle(arCategory?.title),
          normalizeTitle(enCategory?.title),
          locale,
        ),
        icon:
          arCategory?.icon ??
          enCategory?.icon ??
          parent.icon ??
          "IconSparkles",
        itemCount: arCategory?.items.length ?? 0,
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
  const arCategory = arCategories[id];
  if (!arCategory) return null;

  const enCategory = enCategories[id];
  const title = localizedTitle(
    normalizeTitle(arCategory.title),
    normalizeTitle(enCategory?.title),
    locale,
  );
  const enItemsById = new Map(
    (enCategory?.items ?? []).map((item) => [item.id, item]),
  );

  const parent = parents.find(
    (item) => item.id === (categoryParentMap.get(id) ?? ""),
  );
  const categoryIcon =
    arCategory.icon ?? enCategory?.icon ?? parent?.icon ?? "IconSparkles";
  const items = arCategory.items.map((arItem, index) => {
    const enItem = enItemsById.get(arItem.id);
    const count = Number(arItem.count) > 0 ? Number(arItem.count) : 1;
    return {
      id: arItem.id,
      number: arItem.id || index + 1,
      category: id,
      categoryId: id,
      icon: arItem.icon ?? enItem?.icon ?? categoryIcon,
      count: String(arItem.count ?? count),
      totalCount: count,
      currentCount: 0,
      content: pickText(locale, arItem.content, enItem?.content),
      description: pickText(locale, arItem.description, enItem?.description),
      reference: pickText(locale, arItem.reference, enItem?.reference),
    } satisfies AzkarItem;
  });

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
  locale: string = "ar",
): number {
  const id = resolveAzkarCategoryId(categoryId);
  const arCategory = arCategories[id];
  if (!arCategory) return 0;
  if (locale === "ar") return arCategory.items.length;
  return enCategories[id]?.items.length ?? arCategory.items.length;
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
