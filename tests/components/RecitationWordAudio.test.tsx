import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WordAudioButton } from "@/components/recitation/WordAudioButton";
import { LanguageContext } from "@/context/general/LanguageContext";

function renderButton(
  audio: {
    activeKey: string | null;
    status: "idle" | "loading" | "playing" | "error";
    errorKey: string | null;
  },
  compact = false,
) {
  const onPlay = vi.fn();
  const onStop = vi.fn();
  const view = render(
    <LanguageContext.Provider
      value={{
        language: "en",
        dir: "ltr",
        setLanguage: () => {},
        toggleLanguage: () => {},
        isHydrated: true,
      }}
    >
      <WordAudioButton
        wordKey="112:1:2"
        audio={audio}
        onPlay={onPlay}
        onStop={onStop}
        compact={compact}
      />
    </LanguageContext.Provider>,
  );
  return { ...view, onPlay, onStop };
}

describe("WordAudioButton", () => {
  it("plays and stops the word clip", () => {
    const idle = renderButton({
      activeKey: null,
      status: "idle",
      errorKey: null,
    });
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    expect(idle.onPlay).toHaveBeenCalledWith("112:1:2");
    idle.unmount();

    const playing = renderButton({
      activeKey: "112:1:2",
      status: "playing",
      errorKey: null,
    });
    const stopButton = screen.getByRole("button", { name: "Stop" });
    expect(stopButton).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(stopButton);
    expect(playing.onStop).toHaveBeenCalled();
  });

  it("shows loading and unavailable states", () => {
    const loading = renderButton({
      activeKey: "112:1:2",
      status: "loading",
      errorKey: null,
    });
    expect(
      screen.getByRole("button", { name: "Loading audio…" }),
    ).toBeInTheDocument();
    loading.unmount();

    renderButton({
      activeKey: null,
      status: "error",
      errorKey: "112:1:2",
    });
    expect(
      screen.getByText("Word audio is unavailable."),
    ).toBeInTheDocument();
  });
});
