import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { playSurahAyah } = vi.hoisted(() => ({ playSurahAyah: vi.fn() }));

vi.mock("@/context/features/QuranAudioContext", () => ({
  useQuranAudio: () => ({
    playSurahAyah,
    isPlayerVisible: false,
    isPlaying: false,
    activeAyahIndex: -1,
    surahNumber: 0,
  }),
}));

import { useAyahAudio } from "@/hooks/readQuran/useAyahAudio";

describe("useAyahAudio", () => {
  it("passes the khatma queue so playback continues into the next surah", () => {
    const { result } = renderHook(() =>
      useAyahAudio(2, 5, undefined, [2, 3, 4]),
    );

    result.current.handleListenClick();

    expect(playSurahAyah).toHaveBeenCalledWith(2, 4, undefined, [2, 3, 4]);
  });

  it("keeps the normal single-surah behavior without a queue", () => {
    const { result } = renderHook(() => useAyahAudio(2, 5));

    result.current.handleListenClick();

    expect(playSurahAyah).toHaveBeenLastCalledWith(2, 4, undefined, undefined);
  });
});
