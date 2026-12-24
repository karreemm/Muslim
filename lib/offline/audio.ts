import { getReciter } from "@/constants/recitersData";
import { surahNames } from "@/constants/quranData";
import { AUDIO_OFFLINE_CACHE } from "@/lib/offline/constants";
import { preferSmallerAyahAudio } from "@/lib/services/listenQuran/audioSource";
import { fetchSurahByNumber } from "@/lib/services/listenQuran/GetSurah";
import { STORAGE_KEYS, readString, writeString } from "@/lib/storage";

export type OfflineAudioMode = "ayah" | "surah";

export interface OfflineAudioEntry {
  id: string;
  mode: OfflineAudioMode;
  surah: number;
  /** Reciter id for read-mode downloads, edition id for listen-mode downloads. */
  sourceId: string;
  urls: string[];
  reciterNameAr: string;
  reciterNameEn: string;
  surahNameAr: string;
  surahNameEn: string;
  rewayaAr?: string;
  rewayaEn?: string;
  styleAr?: string;
  styleEn?: string;
  durationSeconds?: number;
  bytes: number;
  downloadedAt: number;
}

export interface OfflineAudioProgress {
  completed: number;
  total: number;
  bytes: number;
}

export interface OfflineListenTrackInput {
  editionId: string;
  surah: number;
  url: string;
  reciterNameAr: string;
  reciterNameEn: string;
  rewayaAr: string;
  rewayaEn: string;
  styleAr: string;
  styleEn: string;
  surahNameAr: string;
  surahNameEn: string;
  durationSeconds?: number;
}

const READ_DOWNLOAD_CONCURRENCY = 4;

export function offlineAudioEntryId(
  mode: OfflineAudioMode,
  sourceId: string,
  surah: number,
): string {
  return `${mode}:${encodeURIComponent(sourceId)}:${surah}`;
}

function isValidEntry(value: unknown): value is OfflineAudioEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<OfflineAudioEntry>;
  return (
    typeof entry.id === "string" &&
    (entry.mode === "ayah" || entry.mode === "surah") &&
    typeof entry.surah === "number" &&
    typeof entry.sourceId === "string" &&
    Array.isArray(entry.urls) &&
    entry.urls.every((url) => typeof url === "string") &&
    typeof entry.reciterNameAr === "string" &&
    typeof entry.reciterNameEn === "string" &&
    typeof entry.surahNameAr === "string" &&
    typeof entry.surahNameEn === "string" &&
    typeof entry.bytes === "number" &&
    typeof entry.downloadedAt === "number"
  );
}

export function readOfflineAudioManifest(): OfflineAudioEntry[] {
  try {
    const raw = readString(STORAGE_KEYS.offlineAudioManifest, "[]");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
  } catch {
    return [];
  }
}

export function writeOfflineAudioManifest(entries: OfflineAudioEntry[]): void {
  try {
    writeString(STORAGE_KEYS.offlineAudioManifest, JSON.stringify(entries));
  } catch {
    // Storage can be unavailable in private mode; keep in-memory state.
  }
}

export function listenTrackFromEntry(
  entry: OfflineAudioEntry,
): OfflineListenTrackInput | null {
  if (entry.mode !== "surah") return null;
  const url = entry.urls[0];
  if (!url) return null;
  return {
    editionId: entry.sourceId,
    surah: entry.surah,
    url,
    reciterNameAr: entry.reciterNameAr,
    reciterNameEn: entry.reciterNameEn,
    rewayaAr: entry.rewayaAr ?? "",
    rewayaEn: entry.rewayaEn ?? "",
    styleAr: entry.styleAr ?? "",
    styleEn: entry.styleEn ?? "",
    surahNameAr: entry.surahNameAr,
    surahNameEn: entry.surahNameEn,
    durationSeconds: entry.durationSeconds,
  };
}

export async function downloadReadSurahAudio({
  reciterId,
  surahNumber,
  onProgress,
  signal,
}: {
  reciterId: string;
  surahNumber: number;
  onProgress?: (progress: OfflineAudioProgress) => void;
  signal?: AbortSignal;
}): Promise<OfflineAudioEntry> {
  if (typeof caches === "undefined") {
    throw new Error("Cache Storage is unavailable");
  }
  const surah = await fetchSurahByNumber(surahNumber, reciterId);
  const reciter = getReciter(reciterId);
  const meta = surahNames[surahNumber - 1];
  if (!surah || !reciter || !meta) {
    throw new Error("Surah audio is unavailable");
  }

  const urls = surah.ayahs.map((ayah) =>
    preferSmallerAyahAudio(ayah.audio, reciterId),
  );
  const durationUrl = `/data/listenQuran/durations/everyayah/${encodeURIComponent(reciterId)}.json`;
  const cache = await caches.open(AUDIO_OFFLINE_CACHE);
  const total = urls.length;
  let completed = 0;
  let bytes = 0;
  let lastProgressAt = 0;
  const attemptUrls: string[] = [];

  const report = (force = false) => {
    const now = performance.now();
    if (!force && now - lastProgressAt < 180) return;
    lastProgressAt = now;
    onProgress?.({ completed, total, bytes });
  };
  report(true);

  let cursor = 0;
  let failed = false;
  const worker = async () => {
    while (!failed) {
      const index = cursor;
      cursor += 1;
      if (index >= urls.length) return;
      const url = urls[index];
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      const existing = await cache.match(url);
      if (existing) {
        bytes += Number(existing.headers.get("content-length")) || 0;
        completed += 1;
        report();
        continue;
      }
      const response = await fetch(url, {
        cache: "no-store",
        credentials: "omit",
        signal,
      });
      if (!response.ok) {
        failed = true;
        throw new Error(`Failed to download audio: ${response.status}`);
      }
      const buffer = await response.arrayBuffer();
      const contentType = response.headers.get("content-type") || "audio/mpeg";
      await cache.put(
        url,
        new Response(buffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(buffer.byteLength),
            "Accept-Ranges": "bytes",
            "Access-Control-Allow-Origin": "*",
          },
        }),
      );
      attemptUrls.push(url);
      bytes += buffer.byteLength;
      completed += 1;
      report();
    }
  };

  try {
    const results = await Promise.allSettled(
      Array.from({ length: READ_DOWNLOAD_CONCURRENCY }, () => worker()),
    );
    const failure = results.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    if (failure) throw failure.reason;

    try {
      const response = await fetch(durationUrl, {
        cache: "no-store",
        signal,
      });
      if (response.ok) {
        const buffer = await response.arrayBuffer();
        await cache.put(
          durationUrl,
          new Response(buffer, {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Content-Length": String(buffer.byteLength),
            },
          }),
        );
        attemptUrls.push(durationUrl);
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      // Duration metadata is optional; playback can still work without it.
    }
  } catch (error) {
    await Promise.allSettled(
      attemptUrls.map((url) => cache.delete(url)),
    );
    throw error;
  }

  report(true);
  return {
    id: offlineAudioEntryId("ayah", reciterId, surahNumber),
    mode: "ayah",
    surah: surahNumber,
    sourceId: reciterId,
    urls: [
      ...urls,
      ...(attemptUrls.includes(durationUrl) ? [durationUrl] : []),
    ],
    reciterNameAr: reciter.NameAr,
    reciterNameEn: reciter.NameEn,
    surahNameAr: meta.ar,
    surahNameEn: meta.en,
    bytes,
    downloadedAt: Date.now(),
  };
}

export async function downloadListenSurahAudio({
  track,
  onProgress,
  signal,
}: {
  track: OfflineListenTrackInput;
  onProgress?: (progress: OfflineAudioProgress) => void;
  signal?: AbortSignal;
}): Promise<OfflineAudioEntry> {
  if (typeof caches === "undefined") {
    throw new Error("Cache Storage is unavailable");
  }
  const cache = await caches.open(AUDIO_OFFLINE_CACHE);
  let response: Response;
  try {
    response = await fetch(track.url, {
      cache: "no-store",
      credentials: "omit",
      signal,
    });
  } catch (error) {
    throw error;
  }
  if (!response.ok) {
    throw new Error(`Failed to download surah audio: ${response.status}`);
  }

  const totalBytes = Number(response.headers.get("content-length")) || 0;
  let loaded = 0;
  let lastProgressAt = 0;
  const report = (force = false) => {
    const now = performance.now();
    if (!force && now - lastProgressAt < 180) return;
    lastProgressAt = now;
    onProgress?.({
      completed: loaded,
      total: totalBytes || 0,
      bytes: loaded,
    });
  };
  report(true);

  try {
    const contentType = response.headers.get("content-type") || "audio/mpeg";
    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Access-Control-Allow-Origin", "*");
    if (totalBytes > 0) {
      headers.set("Content-Length", String(totalBytes));
    }

    if (response.body) {
      const stream = response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            loaded += chunk.byteLength;
            report();
            controller.enqueue(chunk);
          },
        }),
      );
      await cache.put(
        track.url,
        new Response(stream, { status: 200, headers }),
      );
    } else {
      const buffer = await response.arrayBuffer();
      loaded = buffer.byteLength;
      headers.set("Content-Length", String(buffer.byteLength));
      await cache.put(
        track.url,
        new Response(buffer, { status: 200, headers }),
      );
    }
  } catch (error) {
    await cache.delete(track.url).catch(() => {});
    throw error;
  }

  report(true);
  return {
    id: offlineAudioEntryId("surah", track.editionId, track.surah),
    mode: "surah",
    surah: track.surah,
    sourceId: track.editionId,
    urls: [track.url],
    reciterNameAr: track.reciterNameAr,
    reciterNameEn: track.reciterNameEn,
    surahNameAr: track.surahNameAr,
    surahNameEn: track.surahNameEn,
    rewayaAr: track.rewayaAr,
    rewayaEn: track.rewayaEn,
    styleAr: track.styleAr,
    styleEn: track.styleEn,
    durationSeconds: track.durationSeconds,
    bytes: loaded,
    downloadedAt: Date.now(),
  };
}

export async function removeStoredAudioEntry(
  entry: OfflineAudioEntry,
  remainingEntries: OfflineAudioEntry[] = [],
): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    const stillReferenced = new Set(
      remainingEntries.flatMap((item) => item.urls),
    );
    const removable = entry.urls.filter((url) => !stillReferenced.has(url));
    if (removable.length === 0) return;
    const cache = await caches.open(AUDIO_OFFLINE_CACHE);
    await Promise.allSettled(removable.map((url) => cache.delete(url)));
  } catch {
    // Cache may already be gone.
  }
}

/**
 * Resolve a downloaded audio URL to a Blob URL for offline playback. Blob
 * URLs avoid browser/service-worker Range quirks on cached media, especially
 * on iOS Safari, while still reading from Cache Storage. Callers own the
 * returned URL and should revoke it when the source is no longer needed.
 */
export async function getCachedAudioBlobUrl(
  url: string,
): Promise<string | null> {
  if (
    typeof caches === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }
  try {
    const cache = await caches.open(AUDIO_OFFLINE_CACHE);
    const cached = await cache.match(url);
    if (!cached) return null;
    const blob = await cached.blob();
    if (!blob.size) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function clearStoredAudioCache(): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    await caches.delete(AUDIO_OFFLINE_CACHE);
  } catch {
    // Ignore cache deletion failures.
  }
}
