import { useEffect, useState } from "react";
import { getAzkarItemSync, AzkarItem } from "@/lib/services/azkar/GetAzkar";
import { AzkarCategories } from "@/constants/azkarData";

/**
 * Custom hook to manage fetching a single zekr item
 * @param categoryId - The category ID to fetch the zekr from
 * @param zekrNumber - The specific zekr number to fetch
 * @returns Object containing zekr data, zekr metadata, loading state, and error state
 */
export function useSingleZekr(categoryId: string, zekrNumber: number) {
  const [zekr, setZekr] = useState<AzkarItem | null>(() =>
    getAzkarItemSync(categoryId, zekrNumber),
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setError(null);
      setZekr(getAzkarItemSync(categoryId, zekrNumber));
    } catch (err) {
      console.error("Error fetching Zekr:", err);
      setError("Failed to fetch Zekr");
      setZekr(null);
    } finally {
      setLoading(false);
    }
  }, [categoryId, zekrNumber]);

  const zekrData = zekr
    ? (AzkarCategories.find((b) => b.ar === zekr.category) ?? null)
    : null;

  return {
    zekr,
    zekrData,
    loading,
    error,
    refetch: () => {
      try {
        setError(null);
        setZekr(getAzkarItemSync(categoryId, zekrNumber));
      } catch (err) {
        console.error("Error fetching Zekr:", err);
        setError("Failed to fetch Zekr");
        setZekr(null);
      } finally {
        setLoading(false);
      }
    },
  };
}
