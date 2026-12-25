const ALLOWED_AUDIO_HOSTS = new Set([
  "cdn.islamic.network",
  "server8.mp3quran.net",
  "server15.mp3quran.net",
  "cdn.mp3quran.net",
  "download.quranicaudio.com",
  "www.everyayah.com",
]);

const MAX_AUDIO_URLS = 300;
const DOWNLOAD_CONCURRENCY = 6;
const OBJECT_URL_LIFETIME_MS = 60_000;

export interface AudioDownloadProgress {
  completed: number;
  total: number;
}

export interface DownloadAudioOptions {
  urls: string[];
  fileName: string;
  signal?: AbortSignal;
  onProgress?: (progress: AudioDownloadProgress) => void;
}

export function isAllowedAudioDownloadUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    return url.protocol === "https:" && ALLOWED_AUDIO_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export function sanitizeDownloadFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[-\s]+|[-\s]+$/g, "")
    .slice(0, 120);
  return cleaned || "surah";
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `${sanitizeDownloadFileName(fileName)}.mp3`;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), OBJECT_URL_LIFETIME_MS);
}

async function fetchAudioBlob(url: string, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(url, {
    method: "GET",
    mode: "cors",
    credentials: "omit",
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Audio request failed with HTTP ${response.status}`);
  }
  const blob = await response.blob();
  if (blob.size === 0) {
    throw new Error("Audio response was empty");
  }
  return blob;
}

/**
 * Downloads one full-surah MP3 or a list of per-ayah MP3s directly from the
 * audio CDNs in the browser. Per-ayah files are concatenated in order into a
 * single MP3 Blob; no audio bytes pass through the app server.
 */
export async function downloadAudioFromUrls({
  urls,
  fileName,
  signal,
  onProgress,
}: DownloadAudioOptions): Promise<void> {
  if (urls.length === 0) {
    throw new Error("No audio URLs provided");
  }
  if (urls.length > MAX_AUDIO_URLS) {
    throw new Error("Too many audio URLs provided");
  }
  if (urls.some((url) => !isAllowedAudioDownloadUrl(url))) {
    throw new Error("One or more audio URLs are not allowed");
  }

  const parts: (Blob | undefined)[] = new Array(urls.length);
  let completed = 0;
  let cursor = 0;
  onProgress?.({ completed, total: urls.length });

  const worker = async () => {
    while (cursor < urls.length) {
      const index = cursor;
      cursor += 1;
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      parts[index] = await fetchAudioBlob(urls[index], signal);
      completed += 1;
      onProgress?.({ completed, total: urls.length });
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(DOWNLOAD_CONCURRENCY, urls.length) }, () => worker()),
  );

  const ordered = parts as Blob[];
  const output =
    ordered.length === 1 ? ordered[0] : new Blob(ordered, { type: "audio/mpeg" });
  triggerBlobDownload(output, fileName);
}
