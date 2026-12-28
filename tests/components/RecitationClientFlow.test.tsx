import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import RecitationClient from "@/app/[locale]/(pages)/recitation/RecitationClient";
import { LanguageContext } from "@/context/general/LanguageContext";

const mocks = vi.hoisted(() => ({
  micStart: vi.fn(),
  micStop: vi.fn(),
  workerStart: vi.fn(),
  workerPushAudio: vi.fn(),
  workerEnd: vi.fn(),
  callbacks: {
    current: null as {
      onEvent?: (event: unknown) => void;
      onEnded?: (events: unknown[], mistakes: unknown[]) => void;
    } | null,
  },
}));

const passage = {
  surah: 112,
  fromAyah: 1,
  toAyah: 1,
  pageNumbers: [604],
  verses: [],
  expectedAyahs: [
    {
      surah: 112,
      ayah: 1,
      words: [
        {
          key: "112:1:1",
          surah: 112,
          ayah: 1,
          index: 1,
          rawText: "word-1",
          displayText: "word-1",
        },
        {
          key: "112:1:2",
          surah: 112,
          ayah: 1,
          index: 2,
          rawText: "word-2",
          displayText: "word-2",
        },
      ],
    },
  ],
  inScopeWordIds: new Set([1, 2]),
};

vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams("surah=112&mode=range&from=1&to=1"),
}));

vi.mock("@/lib/recitation/data/recitationPassage", () => ({
  getRecitationPassage: vi.fn(async () => passage),
}));

vi.mock("@/lib/recitation/offline", () => ({
  checkRecitationOfflineReady: vi.fn(async () => true),
  cacheRecitationOfflineData: vi.fn(async () => {}),
}));

vi.mock("@/lib/offline/serviceWorker", () => ({
  enableOfflineMode: vi.fn(async () => {}),
}));

vi.mock("@/hooks/recitation/useRecitationFollow", () => ({
  useRecitationFollow: () => ({ follow: true, resume: () => {} }),
}));

vi.mock("@/hooks/recitation/useRecitationWorker", () => ({
  useRecitationWorker: (options: typeof mocks.callbacks.current) => {
    mocks.callbacks.current = options;
    const status = "ready" as const;
    return {
      status,
      progress: null,
      model: null,
      capabilities: null,
      error: null,
      init: async () => {},
      start: (
        surah: number,
        fromAyah: number,
        toAyah: number,
        pronunciation: boolean,
      ) => mocks.workerStart(surah, fromAyah, toAyah, pronunciation),
      pushAudio: (samples: Float32Array, sampleRate: number) =>
        mocks.workerPushAudio(samples, sampleRate),
      end: async () => {
        mocks.workerEnd();
        mocks.callbacks.current?.onEnded?.([], []);
      },
      dispose: () => {},
    };
  },
}));

vi.mock("@/hooks/recitation/useMicCapture", async () => {
  const React = await import("react");
  return {
    useMicCapture: () => {
      const [active, setActive] = React.useState(false);
      return {
        active,
        level: 0,
        error: null,
        start: async (onAudio: unknown, onLevel: unknown) => {
          mocks.micStart(onAudio, onLevel);
          setActive(true);
        },
        stop: async () => {
          mocks.micStop();
          setActive(false);
        },
      };
    },
  };
});

vi.mock("@/components/recitation/RecitationPageView", async () => {
  const React = await import("react");
  return {
    RecitationPageView: ({ state }: { state: any }) => {
      const lastKey = state.order[state.order.length - 1];
      return React.createElement("div", {
        "data-testid": "live-page",
        "data-last-status": state.words.get(lastKey)?.status ?? "none",
      });
    },
  };
});

function renderClient() {
  return render(
    <LanguageContext.Provider
      value={{
        language: "en",
        dir: "ltr",
        setLanguage: () => {},
        toggleLanguage: () => {},
        isHydrated: true,
      }}
    >
      <RecitationClient />
    </LanguageContext.Provider>,
  );
}

async function launchAndStart() {
  renderClient();
  const launch = await screen.findByRole("button", { name: "Launch" });
  fireEvent.click(launch);

  const start = await screen.findByRole("button", {
    name: "Start recitation",
  });
  expect(start).toHaveClass("recitation-start-highlight");
  expect(mocks.micStart).not.toHaveBeenCalled();
  expect(mocks.workerStart).toHaveBeenCalledWith(112, 1, 1, true);

  fireEvent.click(start);
  await waitFor(() => expect(mocks.micStart).toHaveBeenCalledTimes(1));
  await screen.findByRole("button", { name: "Pause" });
}

function finalWordCorrectEvent() {
  return {
    type: "position",
    v: 1,
    timeMs: 100,
    referenceVersion: "ref-v3",
    expected: null,
    observed: [
      {
        word: { surah: 112, ayah: 1, word: 2 },
        span: {
          start: { surah: 112, ayah: 1, word: 1 },
          end: { surah: 112, ayah: 1, word: 2 },
        },
        confidence: 0.9,
        cost: 0,
        per: 0,
      },
    ],
    state: "locked",
  };
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("recitationDownloaded", "1");
  vi.clearAllMocks();
  mocks.callbacks.current = null;
});

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("RecitationClient start and auto-finish flow", () => {
  it("launches without starting the mic, highlights Start, and auto-finishes after the final word", async () => {
    await launchAndStart();

    await act(async () => {
      mocks.callbacks.current?.onEvent?.(finalWordCorrectEvent());
    });
    await waitFor(() =>
      expect(screen.getByTestId("live-page")).toHaveAttribute(
        "data-last-status",
        "correct",
      ),
    );

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(mocks.micStop).not.toHaveBeenCalled();
    expect(mocks.workerEnd).not.toHaveBeenCalled();

    await waitFor(
      () => expect(mocks.micStop).toHaveBeenCalledTimes(1),
      { timeout: 4500 },
    );
    await waitFor(() => expect(mocks.workerEnd).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByText("Word recitation accuracy")).toBeInTheDocument(),
    );
  }, 8000);

  it("waits while the reciter is still making sound after the last word", async () => {
    await launchAndStart();
    const onLevel = mocks.micStart.mock.calls[0]?.[1] as
      | ((level: number) => void)
      | undefined;
    expect(onLevel).toBeTypeOf("function");

    await act(async () => {
      mocks.callbacks.current?.onEvent?.(finalWordCorrectEvent());
    });
    await waitFor(() =>
      expect(screen.getByTestId("live-page")).toHaveAttribute(
        "data-last-status",
        "correct",
      ),
    );

    const soundTimer = setInterval(() => onLevel?.(0.4), 100);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1400));
      expect(mocks.micStop).not.toHaveBeenCalled();
      expect(mocks.workerEnd).not.toHaveBeenCalled();
    } finally {
      clearInterval(soundTimer);
    }

    await waitFor(
      () => expect(mocks.micStop).toHaveBeenCalledTimes(1),
      { timeout: 5000 },
    );
    await waitFor(() => expect(mocks.workerEnd).toHaveBeenCalledTimes(1));
  }, 10000);

  it("cancels auto-finish if the last word becomes wrong and keeps manual Finish", async () => {
    await launchAndStart();

    await act(async () => {
      mocks.callbacks.current?.onEvent?.(finalWordCorrectEvent());
    });
    await waitFor(() =>
      expect(screen.getByTestId("live-page")).toHaveAttribute(
        "data-last-status",
        "correct",
      ),
    );

    await new Promise((resolve) => setTimeout(resolve, 250));
    await act(async () => {
      mocks.callbacks.current?.onEvent?.({
        type: "checker",
        v: 1,
        id: "wrong-last",
        timeMs: 200,
        state: "confirmed",
        errorClass: "wrong_word",
        location: { surah: 112, ayah: 1, word: 2 },
        confidence: 0.9,
      });
    });
    await waitFor(() =>
      expect(screen.getByTestId("live-page")).toHaveAttribute(
        "data-last-status",
        "wrong",
      ),
    );

    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(mocks.micStop).not.toHaveBeenCalled();
    expect(mocks.workerEnd).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(mocks.micStop).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.workerEnd).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByText("Word recitation accuracy")).toBeInTheDocument(),
    );
  });
});
