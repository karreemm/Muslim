import { describe, expect, it } from "vitest";
import { preferSmallerAyahAudio } from "@/lib/services/listenQuran/audioSource";

describe("preferSmallerAyahAudio", () => {
  it("uses the smallest bitrate available on the same CDN host", () => {
    expect(
      preferSmallerAyahAudio(
        "https://cdn.islamic.network/quran/audio/128/ar.alafasy/239.mp3",
        "ar.alafasy",
      ),
    ).toBe("https://cdn.islamic.network/quran/audio/64/ar.alafasy/239.mp3");

    expect(
      preferSmallerAyahAudio(
        "https://cdn.islamic.network/quran/audio/128/ar.ibrahimakhbar/239.mp3",
        "ar.ibrahimakhbar",
      ),
    ).toBe("https://cdn.islamic.network/quran/audio/32/ar.ibrahimakhbar/239.mp3");
  });

  it("keeps 128 kbps for reciters without a smaller file", () => {
    expect(
      preferSmallerAyahAudio(
        "https://cdn.islamic.network/quran/audio/128/ar.minshawi/239.mp3",
        "ar.minshawi",
      ),
    ).toBe("https://cdn.islamic.network/quran/audio/128/ar.minshawi/239.mp3");
  });

  it("leaves unknown reciters and non-CDN URLs untouched", () => {
    expect(
      preferSmallerAyahAudio(
        "https://cdn.islamic.network/quran/audio/128/unknown/239.mp3",
        "unknown",
      ),
    ).toBe("https://cdn.islamic.network/quran/audio/128/unknown/239.mp3");

    expect(
      preferSmallerAyahAudio("https://example.com/239.mp3", "ar.alafasy"),
    ).toBe("https://example.com/239.mp3");
  });
});
