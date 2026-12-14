import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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

function renderSetup({
  workerStatus = "loading",
  currentProgress = null,
  preparingPassage = false,
}: {
  workerStatus?: RecitationWorkerStatus;
  currentProgress?: LoadProgress | null;
  preparingPassage?: boolean;
}) {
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

    expect(screen.getByText("Starting…")).toBeInTheDocument();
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
});
