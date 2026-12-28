import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ResultSummary } from "@/components/recitation/ResultSummary";
import { LanguageContext } from "@/context/general/LanguageContext";
import type { RecitationPassage } from "@/lib/recitation/data/recitationPassage";
import type { ExpectedAyah } from "@/lib/recitation/data/quranWords.adapter";
import { createRecitationState } from "@/lib/recitation/engine/tilawaReducer";

const expected: ExpectedAyah[] = [
  {
    surah: 1,
    ayah: 1,
    words: [
      {
        key: "1:1:1",
        surah: 1,
        ayah: 1,
        index: 1,
        rawText: "word-1",
        displayText: "word-1",
      },
    ],
  },
];

function renderSummary(onPlayWordAudio?: (key: string) => void) {
  const state = createRecitationState(expected);
  const word = state.words.get("1:1:1")!;
  word.status = "correct";
  word.revealed = true;
  state.reachedIndex = 0;
  state.pronunciationNotes.set("note-1", {
    id: "note-1",
    key: "1:1:1",
    errorClass: "madd_natural",
    state: "confirmed",
    confidence: 0.9,
    timeMs: 10,
    madd: {
      held: 1.5,
      expected: { min: 4, max: 5 },
      direction: "short",
      rule: "muttasil",
    },
  });
  state.pronunciationNotes.set("note-2", {
    id: "note-2",
    key: "1:1:1",
    errorClass: "tafkheem",
    state: "confirmed",
    confidence: 0.85,
    timeMs: 20,
    expected: "mofakham",
    observed: "moraqaq",
  });

  const passage: RecitationPassage = {
    surah: 1,
    fromAyah: 1,
    toAyah: 1,
    pageNumbers: [1],
    verses: [],
    expectedAyahs: expected,
    inScopeWordIds: new Set(),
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
      <ResultSummary
        passage={passage}
        state={state}
        onRetry={() => {}}
        onChange={() => {}}
        wordAudio={{
          activeKey: null,
          status: "idle",
          errorKey: null,
        }}
        onPlayWordAudio={onPlayWordAudio}
        onStopWordAudio={() => {}}
      />
    </LanguageContext.Provider>,
  );
}

describe("ResultSummary pronunciation details", () => {
  it("combines tajweed details with the incorrect word list", () => {
    renderSummary();

    expect(screen.getByText("Word recitation accuracy")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getAllByText("Wrong").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Ayah Num/)).toBeInTheDocument();
    expect(screen.getByText("Pronunciation & tajweed")).toBeInTheDocument();
    expect(screen.getByText("Madd length")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Measured 1\.5 counts — shorter than required \(4–5 counts\)/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tafkheem (heavy/light letter)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Expected heavy \(tafkheem\); heard light \(tarqeeq\)/),
    ).toBeInTheDocument();
  });

  it("adds a Listen button to each reviewed word", () => {
    const onPlay = vi.fn();
    renderSummary(onPlay);

    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    expect(onPlay).toHaveBeenCalledWith("1:1:1");
  });
});
