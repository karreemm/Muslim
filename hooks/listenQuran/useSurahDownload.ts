import { useState } from "react";
import { downloadAudioFromUrls } from "@/lib/services/audioDownload";
import { Surah } from "@/lib/services/listenQuran/GetSurah";

type Progress = "idle" | "downloading" | "error";

export function useSurahDownload(surah: Surah | null, surahNumber: number) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<Progress>("idle");

  const downloadSurah = async (): Promise<{ success: boolean; error?: string }> => {
    if (!surah) return { success: false, error: "No surah data available" };

    setIsDownloading(true);
    setProgress("downloading");

    try {
      // Audio is fetched and joined in the browser directly from the audio
      // CDNs, so no download bytes pass through the app server.
      await downloadAudioFromUrls({
        urls: surah.ayahs.map((ayah) => ayah.audio),
        fileName: surah.name ?? `Surah-${surahNumber}`,
      });
      return { success: true };
    } catch (error) {
      console.error("useSurahDownload error:", error);
      setProgress("error");
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    } finally {
      setTimeout(() => {
        setIsDownloading(false);
        setProgress("idle");
      }, 2_000);
    }
  };

  return { downloadSurah, isDownloading, progress };
}
