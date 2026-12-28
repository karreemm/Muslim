import { describe, expect, it } from "vitest";
import { getRecitationOfflineUrls } from "@/lib/recitation/offline";
import {
  wordAudioUrl,
  wordAudioUrlForKey,
} from "@/lib/recitation/wordAudio";

describe("word audio URLs", () => {
  it("uses Quran.com's padded word-by-word CDN pattern", () => {
    expect(wordAudioUrl(1, 1, 1)).toBe(
      "https://audio.qurancdn.com/wbw/001_001_001.mp3",
    );
    expect(wordAudioUrl(112, 1, 2)).toBe(
      "https://audio.qurancdn.com/wbw/112_001_002.mp3",
    );
    expect(wordAudioUrlForKey("1:7:9")).toBe(
      "https://audio.qurancdn.com/wbw/001_007_009.mp3",
    );
  });

  it("maps the split 37:130 engine words to the single Quran.com clip", () => {
    expect(wordAudioUrlForKey("37:130:3")).toBe(
      "https://audio.qurancdn.com/wbw/037_130_003.mp3",
    );
    expect(wordAudioUrlForKey("37:130:4")).toBe(
      "https://audio.qurancdn.com/wbw/037_130_003.mp3",
    );
  });

  it("rejects malformed keys", () => {
    expect(wordAudioUrlForKey("bad")).toBeNull();
    expect(wordAudioUrlForKey("0:1:1")).toBeNull();
    expect(wordAudioUrlForKey("1:1:0")).toBeNull();
  });

  it("never adds word audio to the offline recitation package", () => {
    expect(
      getRecitationOfflineUrls().some((url) =>
        url.includes("audio.qurancdn.com"),
      ),
    ).toBe(false);
  });
});
