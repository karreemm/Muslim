import { useCallback, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/general/LanguageContext";
import { localizePath } from "@/lib/i18n";
import { DeceasedPerson } from "@/types/sadaqa";
import { logger } from "@/lib/logger";

export default function useDeceasedPage(
  slug: string,
  initialDeceased?: DeceasedPerson | null,
) {
  const router = useRouter();
  const { language } = useLanguage();
  const [deceased, setDeceased] = useState<DeceasedPerson | null>(
    initialDeceased ?? null,
  );
  const [expandedSurah, setExpandedSurah] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(!initialDeceased);
  const [error, setError] = useState<string | null>(null);

  const loadDeceasedData = useCallback(async () => {
    try {
      const response = await fetch(`/api/sadaqa-garya/${slug}`, {
        method: "GET",
      });

      if (response.ok) {
        const data = (await response.json()) as { deceased: DeceasedPerson };
        setDeceased(data.deceased);
        setError(null);
        return;
      }

      setError("No deceased person data found");
      setDeceased(null);
    } catch (error) {
      logger.error("Error loading deceased data:", error);
      setError("Error loading deceased person data");
      setDeceased(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!initialDeceased && slug) {
      loadDeceasedData();
    }
  }, [slug, loadDeceasedData, initialDeceased]);

  const toggleSurahExpansion = (index: number) => {
    setExpandedSurah(expandedSurah === index ? null : index);
  };

  const goHome = () => {
    router.push(localizePath(language, "/"));
  };

  const retryLoading = () => {
    setLoading(true);
    setError(null);
    loadDeceasedData();
  };

  return {
    deceased,
    expandedSurah,
    loading,
    error,

    toggleSurahExpansion,
    goHome,
    retryLoading,

    isDeceasedFound: deceased !== null,
    hasError: error !== null,
  };
}
