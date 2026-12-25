// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  downloadAudioFromUrls,
  isAllowedAudioDownloadUrl,
  sanitizeDownloadFileName,
} from "@/lib/services/audioDownload";

describe("audioDownload", () => {
  const blobUrls = new Map<string, Blob>();
  const clicks: { download: string; href: string }[] = [];
  let nextBlobId = 0;

  beforeEach(() => {
    blobUrls.clear();
    clicks.length = 0;
    nextBlobId = 0;
    vi.stubGlobal("document", {
      createElement: vi.fn(() => ({
        href: "",
        download: "",
        rel: "",
        style: {} as Record<string, string>,
        click() {
          clicks.push({ download: this.download, href: this.href });
        },
        remove: vi.fn(),
      })),
      body: { appendChild: vi.fn() },
    });
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      const value = `blob:test-${(nextBlobId += 1)}`;
      blobUrls.set(value, blob as Blob);
      return value;
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("validates audio download hosts and file names", () => {
    expect(
      isAllowedAudioDownloadUrl(
        "https://www.everyayah.com/data/Abdul_Basit_Mujawwad_128kbps/001001.mp3",
      ),
    ).toBe(true);
    expect(isAllowedAudioDownloadUrl("https://cdn.mp3quran.net/audio/test/001.mp3")).toBe(
      true,
    );
    expect(
      isAllowedAudioDownloadUrl("https://server15.mp3quran.net/audio/test/001.mp3"),
    ).toBe(true);
    expect(isAllowedAudioDownloadUrl("http://cdn.mp3quran.net/audio/001.mp3")).toBe(
      false,
    );
    expect(isAllowedAudioDownloadUrl("https://evil.example/audio.mp3")).toBe(false);
    expect(sanitizeDownloadFileName('  Surah: 1 / "Test"  ')).toBe("Surah- 1 - -Test");
    expect(sanitizeDownloadFileName("   ")).toBe("surah");
  });

  it("downloads a single full-surah MP3 directly from the CDN host", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("https://cdn.mp3quran.net/audio/test/001.mp3");
      return new Response("surah-audio", {
        status: 200,
        headers: { "content-type": "audio/mpeg" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await downloadAudioFromUrls({
      urls: ["https://cdn.mp3quran.net/audio/test/001.mp3"],
      fileName: "Reciter-001",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(clicks).toEqual([{ download: "Reciter-001.mp3", href: "blob:test-1" }]);
    expect(await blobUrls.get("blob:test-1")!.text()).toBe("surah-audio");
  });

  it("joins per-ayah MP3s in source order even when requests finish out of order", async () => {
    const delays: Record<string, number> = {
      "001001.mp3": 40,
      "001002.mp3": 10,
      "001003.mp3": 0,
    };
    const fetchMock = vi.fn(async (url: string) => {
      const file = url.split("/").at(-1)!;
      await new Promise((resolve) => setTimeout(resolve, delays[file]));
      return new Response(`part-${file}`, {
        status: 200,
        headers: { "content-type": "audio/mpeg" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const progress: number[] = [];
    await downloadAudioFromUrls({
      urls: [
        "https://www.everyayah.com/data/Test/001001.mp3",
        "https://www.everyayah.com/data/Test/001002.mp3",
        "https://www.everyayah.com/data/Test/001003.mp3",
      ],
      fileName: "Surah-001",
      onProgress: ({ completed }) => progress.push(completed),
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(clicks).toEqual([{ download: "Surah-001.mp3", href: "blob:test-1" }]);
    expect(await blobUrls.get("blob:test-1")!.text()).toBe(
      "part-001001.mp3part-001002.mp3part-001003.mp3",
    );
    expect(progress.at(-1)).toBe(3);
  });

  it("rejects disallowed URLs and oversized lists before fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      downloadAudioFromUrls({
        urls: ["https://evil.example/001.mp3"],
        fileName: "surah",
      }),
    ).rejects.toThrow(/not allowed/i);
    await expect(
      downloadAudioFromUrls({
        urls: Array.from(
          { length: 301 },
          (_, index) =>
            `https://www.everyayah.com/data/Test/${String(index + 1).padStart(6, "0")}.mp3`,
        ),
        fileName: "surah",
      }),
    ).rejects.toThrow(/too many/i);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(clicks).toHaveLength(0);
  });

  it("surfaces a failed part without triggering a download", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("missing", { status: 404 })),
    );

    await expect(
      downloadAudioFromUrls({
        urls: ["https://www.everyayah.com/data/Test/001001.mp3"],
        fileName: "Surah-001",
      }),
    ).rejects.toThrow(/HTTP 404/);

    expect(clicks).toHaveLength(0);
  });
});
