import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RecitationControls } from "@/components/recitation/RecitationControls";
import { LanguageContext } from "@/context/general/LanguageContext";

function renderControls(overrides: {
  started?: boolean;
  recording?: boolean;
  starting?: boolean;
  onStart?: () => void;
}) {
  const props = {
    summary: "Al-Ikhlas / full surah / 4 ayahs",
    elapsed: 0,
    started: overrides.started ?? false,
    recording: overrides.recording ?? false,
    starting: overrides.starting ?? false,
    follow: true,
    onStart: overrides.onStart ?? (() => {}),
    onResumeFollow: () => {},
    onPause: () => {},
    onResume: () => {},
    onFinish: () => {},
    onHint: () => {},
  };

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
      <RecitationControls {...props} />
    </LanguageContext.Provider>,
  );
}

describe("RecitationControls", () => {
  it("highlights Start before the microphone has started", () => {
    const onStart = vi.fn();
    renderControls({ onStart });

    const start = screen.getByRole("button", { name: "Start recitation" });
    expect(start).toHaveClass("recitation-start-highlight");
    expect(
      screen.getByText("Al-Ikhlas / full surah / 4 ayahs"),
    ).not.toHaveClass("truncate");
    expect(
      screen.queryByRole("button", { name: "Guide" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Finish" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pause" }),
    ).not.toBeInTheDocument();

    fireEvent.click(start);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("renders and updates the WhatsApp-style microphone waveform", () => {
    let listeners: Array<() => void> = [];
    let waveform = Array.from({ length: 96 }, () => 0);
    const subscribe = (listener: () => void) => {
      listeners.push(listener);
      return () => {
        listeners = listeners.filter((item) => item !== listener);
      };
    };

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
        <RecitationControls
          summary="Al-Ikhlas / full surah / 4 ayahs"
          elapsed={3}
          started
          recording
          starting={false}
          follow
          waveformSubscribe={subscribe}
          waveformGet={() => waveform}
          onStart={() => {}}
          onResumeFollow={() => {}}
          onPause={() => {}}
          onResume={() => {}}
          onFinish={() => {}}
          onHint={() => {}}
        />
      </LanguageContext.Provider>,
    );

    const waveformEl = screen.getByTestId("recitation-mic-waveform");
    const firstBar = waveformEl.children[1] as HTMLElement;
    expect(waveformEl).toHaveClass("w-full");
    expect(waveformEl.children).toHaveLength(97);
    expect(firstBar.style.height).toBe("1px");

    act(() => {
      waveform = Array.from({ length: 96 }, () => 1);
      listeners.forEach((listener) => listener());
    });

    expect(firstBar.style.height).toBe("100%");
    view.unmount();
  });

  it("shows Pause and Finish while recording, Resume and Finish when paused", () => {
    const view = renderControls({ started: true, recording: true });

    expect(
      screen.queryByRole("button", { name: "Start recitation" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finish" })).toBeInTheDocument();

    view.rerender(
      <LanguageContext.Provider
        value={{
          language: "en",
          dir: "ltr",
          setLanguage: () => {},
          toggleLanguage: () => {},
          isHydrated: true,
        }}
      >
        <RecitationControls
          summary="Al-Ikhlas / full surah / 4 ayahs"
          elapsed={5}
          started
          recording={false}
          starting={false}
          follow
          onStart={() => {}}
          onResumeFollow={() => {}}
          onPause={() => {}}
          onResume={() => {}}
          onFinish={() => {}}
          onHint={() => {}}
        />
      </LanguageContext.Provider>,
    );

    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finish" })).toBeInTheDocument();
  });
});
