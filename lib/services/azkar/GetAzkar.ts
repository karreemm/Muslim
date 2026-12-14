import azkarData from "@/data/azkar/azkar.json";

export interface AzkarItem {
  category: string;
  count: string;
  totalCount: number;
  currentCount: number;
  description: string;
  reference: string;
  content: string;
  number?: number;
}

export interface AzkarData {
  [category: string]: AzkarItem[];
}

const data = azkarData as unknown as Record<
  string,
  Array<Omit<AzkarItem, "totalCount" | "currentCount" | "number">>
>;

const parseTotalCount = (count: string): number => {
  const parsed = parseInt(count, 10);
  return isNaN(parsed) || parsed <= 0 ? 1 : parsed;
};

/**
 * Azkar are bundled from the pinned dataset so pages render on the server
 * without depending on a third-party request at runtime.
 */
export const getAzkarByCategorySync = (category: string): AzkarItem[] | null => {
  let azkarItems = data[category] || null;

  if (!azkarItems) return null;

  if (category === "أذكار الصباح") {
    azkarItems = azkarItems.filter((_, index) => index !== 0 && index !== 12);
  }

  if (category === "أدعية قرآنية" || category === "أدعية الأنبياء") {
    azkarItems = azkarItems.map((item) => ({
      ...item,
      content: item.content.replace(/\\n',/g, " ").replace(/'|"/g, "").trim(),
      reference: item.reference.trim(),
    }));
  }

  return azkarItems.map((item, index) => ({
    ...item,
    number: index + 1,
    totalCount: parseTotalCount(item.count),
    currentCount: 0,
  }));
};

export const getAzkarCategoryCountSync = (category: string): number =>
  getAzkarByCategorySync(category)?.length ?? 0;

export const getAzkarItemSync = (
  category: string,
  itemNumber: number,
): AzkarItem | null => {
  const azkarItems = getAzkarByCategorySync(category);
  if (azkarItems && itemNumber > 0 && itemNumber <= azkarItems.length) {
    return azkarItems[itemNumber - 1];
  }
  return null;
};

export const getAzkarItemsSync = (
  category: string,
  startNumber: number,
  count: number = 5,
): AzkarItem[] | null => {
  const azkarItems = getAzkarByCategorySync(category);
  if (azkarItems && startNumber > 0 && startNumber <= azkarItems.length) {
    const endNumber = Math.min(startNumber + count - 1, azkarItems.length);
    return azkarItems.slice(startNumber - 1, endNumber);
  }
  return null;
};

export const fetchAzkarByCategory = async (
  category: string,
): Promise<AzkarItem[] | null> => getAzkarByCategorySync(category);

export const fetchAzkarCategoryCount = async (category: string): Promise<number> =>
  getAzkarCategoryCountSync(category);

export const fetchAzkarItem = async (
  category: string,
  itemNumber: number,
): Promise<AzkarItem | null> => getAzkarItemSync(category, itemNumber);

export const fetchAzkarItems = async (
  category: string,
  startNumber: number,
  count: number = 5,
): Promise<AzkarItem[] | null> =>
  getAzkarItemsSync(category, startNumber, count);
