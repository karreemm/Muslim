import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useWordAudio } from "@/hooks/recitation/useWordAudio";

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = "";
  preload = "";
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn((name: string) => {
    if (name === "src") this.src = "";
  });

  constructor() {
    FakeAudio.instances.push(this);
  }
}

beforeEach(() => {
  FakeAudio.instances = [];
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("navigator", { onLine: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useWordAudio", () => {
  it("loads, plays, switches, stops, and cleans up one word clip", () => {
    const { result, unmount } = renderHook(() => useWordAudio());

    act(() => result.current.play("1:1:1"));
    const first = FakeAudio.instances[0];
    expect(first.src).toBe("https://audio.qurancdn.com/wbw/001_001_001.mp3");
    expect(result.current.activeKey).toBe("1:1:1");
    expect(result.current.status).toBe("loading");

    act(() => first.onplaying?.());
    expect(result.current.status).toBe("playing");

    act(() => result.current.play("112:1:2"));
    expect(first.pause).toHaveBeenCalled();
    expect(first.removeAttribute).toHaveBeenCalledWith("src");
    expect(FakeAudio.instances).toHaveLength(2);
    const second = FakeAudio.instances[1];
    expect(second.src).toBe(
      "https://audio.qurancdn.com/wbw/112_001_002.mp3",
    );
    expect(result.current.activeKey).toBe("112:1:2");

    act(() => second.onended?.());
    expect(result.current.activeKey).toBeNull();
    expect(result.current.status).toBe("idle");

    act(() => result.current.play("112:1:1"));
    const third = FakeAudio.instances[2];
    act(() => third.onerror?.());
    expect(result.current.status).toBe("error");
    expect(result.current.errorKey).toBe("112:1:1");

    act(() => result.current.play("112:1:2"));
    const fourth = FakeAudio.instances[3];
    unmount();
    expect(fourth.pause).toHaveBeenCalled();
    expect(fourth.removeAttribute).toHaveBeenCalledWith("src");
  });

  it("shows an error for malformed keys without creating audio", () => {
    const { result } = renderHook(() => useWordAudio());
    act(() => result.current.play("invalid"));
    expect(result.current.status).toBe("error");
    expect(result.current.errorKey).toBe("invalid");
    expect(FakeAudio.instances).toHaveLength(0);
  });
});
