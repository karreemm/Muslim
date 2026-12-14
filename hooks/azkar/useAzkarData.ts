import { useEffect, useState } from "react";
import { getAzkarItemsSync, AzkarItem } from "@/lib/services/azkar/GetAzkar";

export function useAzkarData(categoryId: string, startingNumber: number) {
  const [azkarItems, setAzkarItems] = useState<AzkarItem[] | null>(() =>
    getAzkarItemsSync(categoryId, startingNumber),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setError(null);
      setAzkarItems(getAzkarItemsSync(categoryId, startingNumber));
    } catch (err) {
      console.error("Error fetching Azkar:", err);
      setError("Failed to fetch Azkar items");
      setAzkarItems(null);
    } finally {
      setLoading(false);
    }
  }, [startingNumber, categoryId]);

  return {
    azkarItems,
    loading,
    error,
    refetch: () => {
      try {
        setError(null);
        setAzkarItems(getAzkarItemsSync(categoryId, startingNumber));
      } catch (err) {
        console.error("Error fetching Azkar:", err);
        setError("Failed to fetch Azkar items");
        setAzkarItems(null);
      } finally {
        setLoading(false);
      }
    },
  };
}
