import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LoadProgress } from "@tilawa/core";

import { RecitationSetup } from "@/components/recitation/RecitationSetup";
import { LanguageContext } from "@/context/general/LanguageContext";
import type { RecitationWorkerStatus } from "@/hooks/recitation/useRecitationWorker";

function progress(
  stage: LoadProgress["stage"],
  fraction: number,
): LoadProgress {
  return {
    stage,
    loaded: Math.round(fraction * 100),
    total: 100,
    fraction,
    fromCache: false,
  };
}

function setupElement({
  workerStatus = "loading",
  currentProgress = null,
  preparingPassage = false,
  offlineProgress = null,
}: {
  workerStatus?: RecitationWorkerStatus;
  currentProgress?: LoadProgress | null;
  preparingPassage?: boolean;
  offlineProgress?: { completed: number; total: number } | null;
}) {
  return (
    <LanguageContext.Provider
      value={{
        language: "en",
        dir: "ltr",
        setLanguage: () => {},
        toggleLanguage: () => {},
        isHydrated: true,
      }}
    >
      <RecitationSetup
        surahNumber={112}
        mode="full"
        fromAyah={1}
        toAyah={4}
        summary="Al-Ikhlas / full surah / 4 ayahs"
        workerStatus={workerStatus}
        progress={currentProgress}
        downloaded
        preparingPassage={preparingPassage}
        offlineProgress={offlineProgress}
        error={null}
        onSurahChange={() => {}}
        onModeChange={() => {}}
        onFromChange={() => {}}
        onToChange={() => {}}
        onDownload={() => {}}
        onLaunch={() => {}}
      />
    </LanguageContext.Provider>
  );
}

function renderSetup(options: Parameters<typeof setupElement>[0] = {}) {
  return render(setupElement(options));
}

describe("RecitationSetup start progress", () => {
  it("shows a general starting label and a monotonic bar", async () => {
    const view = renderSetup({
      currentProgress: progress("model", 0.5),
    });

    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "36%",
      );
    });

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
        <RecitationSetup
          surahNumber={112}
          mode="full"
          fromAyah={1}
          toAyah={4}
          summary="Al-Ikhlas / full surah / 4 ayahs"
          workerStatus="loading"
          progress={progress("reference", 0.2)}
          downloaded
          preparingPassage
          error={null}
          onSurahChange={() => {}}
          onModeChange={() => {}}
          onFromChange={() => {}}
          onToChange={() => {}}
          onDownload={() => {}}
          onLaunch={() => {}}
        />
      </LanguageContext.Provider>,
    );

    expect(screen.getByText("Loading…")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "74%",
      );
    });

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
        <RecitationSetup
          surahNumber={112}
          mode="full"
          fromAyah={1}
          toAyah={4}
          summary="Al-Ikhlas / full surah / 4 ayahs"
          workerStatus="ready"
          progress={null}
          downloaded
          preparingPassage
          error={null}
          onSurahChange={() => {}}
          onModeChange={() => {}}
          onFromChange={() => {}}
          onToChange={() => {}}
          onDownload={() => {}}
          onLaunch={() => {}}
        />
      </LanguageContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "96%",
      );
    });

    // A late, lower progress event must not move the bar backwards.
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
        <RecitationSetup
          surahNumber={112}
          mode="full"
          fromAyah={1}
          toAyah={4}
          summary="Al-Ikhlas / full surah / 4 ayahs"
          workerStatus="loading"
          progress={progress("model", 0.1)}
          downloaded
          preparingPassage
          error={null}
          onSurahChange={() => {}}
          onModeChange={() => {}}
          onFromChange={() => {}}
          onToChange={() => {}}
          onDownload={() => {}}
          onLaunch={() => {}}
        />
      </LanguageContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "96%",
      );
    });
  });

  it("defaults pronunciation checks on and reports toggles", () => {
    const onPronunciationChange = vi.fn();
    render(
      <LanguageContext.Provider
        value={{
          language: "en",
          dir: "ltr",
          setLanguage: () => {},
          toggleLanguage: () => {},
          isHydrated: true,
        }}
      >
        <RecitationSetup
          surahNumber={112}
          mode="full"
          fromAyah={1}
          toAyah={4}
          summary="Al-Ikhlas / full surah / 4 ayahs"
          workerStatus="ready"
          progress={null}
          downloaded
          preparingPassage={false}
          error={null}
          pronunciationEnabled
          onPronunciationChange={onPronunciationChange}
          onSurahChange={() => {}}
          onModeChange={() => {}}
          onFromChange={() => {}}
          onToChange={() => {}}
          onDownload={() => {}}
          onLaunch={() => {}}
        />
      </LanguageContext.Provider>,
    );

    const toggle = screen.getByRole("switch");
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(onPronunciationChange).toHaveBeenCalledWith(false);
  });

  it("keeps one continuous bar from model loading through offline caching", async () => {
    const view = renderSetup({
      currentProgress: progress("model", 0.5),
    });
    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "36%",
      );
    });

    view.rerender(
      setupElement({
        workerStatus: "ready",
        offlineProgress: { completed: 0, total: 0 },
      }),
    );
    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "96%",
      );
    });
    expect(screen.getAllByText("Loading…")).toHaveLength(1);

    view.rerender(
      setupElement({
        workerStatus: "ready",
        offlineProgress: { completed: 5, total: 10 },
      }),
    );
    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "98%",
      );
    });

    view.rerender(
      setupElement({
        workerStatus: "ready",
        offlineProgress: { completed: 10, total: 10 },
      }),
    );
    await waitFor(() => {
      expect(screen.getByTestId("recitation-start-progress").style.width).toBe(
        "100%",
      );
    });
    expect(screen.getAllByTestId("recitation-start-progress")).toHaveLength(1);
  });
});
