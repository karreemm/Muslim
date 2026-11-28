import { reciters } from "@/constants/recitersData";

/**
 * Use the smallest bitrate available for this reciter on the original
 * islamic.network CDN. The alquran.cloud URLs default to 128 kbps; 64 kbps
 * halves the download without changing hosts, and 32 kbps is used where that
 * is the only smaller variant available.
 */
export function preferSmallerAyahAudio(
  audioUrl: string,
  reciterId: string,
): string {
  const reciter = reciters.find((entry) => entry.id === reciterId);
  if (!reciter) return audioUrl;
  if (!/\/audio\/\d+\//.test(audioUrl)) return audioUrl;
  return audioUrl.replace(/\/audio\/\d+\//, `/audio/${reciter.audioBitrate}/`);
}
