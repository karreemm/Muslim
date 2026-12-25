"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import type { EngineEvent } from "@tilawa/core";

import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { RecitationLegend } from "@/components/recitation/RecitationLegend";
import { RecitationSetup } from "@/components/recitation/RecitationSetup";
import { RecitationPageView } from "@/components/recitation/RecitationPageView";
import { RecitationControls } from "@/components/recitation/RecitationControls";
import {
  MistakeSheet,
  type RecitationSheetWord,
} from "@/components/recitation/MistakeSheet";
import { ResultSummary } from "@/components/recitation/ResultSummary";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useMicCapture } from "@/hooks/recitation/useMicCapture";
import { useRecitationFollow } from "@/hooks/recitation/useRecitationFollow";
import { useRecitationWorker } from "@/hooks/recitation/useRecitationWorker";
import { surahNames } from "@/constants/quranData";
import { RECITATION_GUIDE_KEY } from "@/lib/recitation/constants";
import { enableOfflineMode } from "@/lib/offline/serviceWorker";
import {
  cacheRecitationOfflineData,
  checkRecitationOfflineReady,
} from "@/lib/recitation/offline";
import { ayahCountUnit } from "@/lib/recitation/format";
import {
  buildLayoutWordBindings,
  type LayoutWordBinding,
} from "@/lib/recitation/data/layoutWordBindings";
import {
  getRecitationPassage,
  type RecitationPassage,
} from "@/lib/recitation/data/recitationPassage";
import {
  createRecitationState,
  finalizeRecitationState,
  recitationReducer,
  type ExtraWord,
  type RecitationState,
} from "@/lib/recitation/engine/tilawaReducer";
import {
  addRecitationHistory,
  createHistoryId,
  type RecitationHistoryEntry,
  type RecitationHistoryMistake,
} from "@/lib/recitation/history";
import { wordKey } from "@/lib/recitation/matching/status";
import { scoreRecitation } from "@/lib/recitation/matching/score";
import type { QuranLayoutWord } from "@/lib/quranLayout/types";
import { readString, writeString } from "@/lib/storage";
import { trackEvent } from "@/lib/analytics/client";

const DOWNLOADED_KEY = "recitationDownloaded";

type Stage = "setup" | "live" | "result";

interface InitialSelection {
  surah: number;
  mode: "full" | "range";
  from: number;
  to: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function parseInitialSelection(params: {
  get: (name: string) => string | null;
  has: (name: string) => boolean;
}): InitialSelection {
  const surahParam = Number(params.get("surah") ?? 1);
  const surahNumber = Number.isInteger(surahParam)
    ? clamp(surahParam, 1, 114)
    : 1;
  const surah = surahNames[surahNumber - 1];
  const fromParam = Number(params.get("from") ?? 1);
  const toParam = Number(params.get("to") ?? surah.ayahs);
  const from = Number.isInteger(fromParam)
    ? clamp(fromParam, 1, surah.ayahs)
    : 1;
  const to = Number.isInteger(toParam)
    ? clamp(toParam, from, surah.ayahs)
    : surah.ayahs;
  const modeParam = params.get("mode");
  const mode =
    modeParam === "full" || modeParam === "range"
      ? modeParam
      : params.has("from")
        ? "range"
        : "full";

  return mode === "full"
    ? { surah: surahNumber, mode, from: 1, to: surah.ayahs }
    : { surah: surahNumber, mode, from, to };
}

function buildHistoryEntry({
  passage,
  state,
  mode,
  surah,
  fromAyah,
  toAyah,
}: {
  passage: RecitationPassage;
  state: RecitationState;
  mode: "full" | "range";
  surah: number;
  fromAyah: number;
  toAyah: number;
}): RecitationHistoryEntry {
  const score = scoreRecitation(state);
  const expectedText = new Map(
    passage.expectedAyahs.flatMap((ayah) =>
      ayah.words.map((word) => [word.key, word.displayText] as const),
    ),
  );

  const mistakes: RecitationHistoryMistake[] = [];
  for (const [key, word] of state.words) {
    if (!["wrong", "missed", "unclear"].includes(word.status)) continue;
    const [, ayah, index] = key.split(":").map(Number);
    mistakes.push({
      key,
      ayah,
      index,
      type: word.status as "wrong" | "missed" | "unclear",
      expectedText: expectedText.get(key),
    });
  }
  for (const extra of state.extras) {
    mistakes.push({
      key: extra.id,
      ayah: extra.location.ayah,
      index: extra.location.word,
      type: "extra",
    });
  }

  return {
    v: 1,
    id: createHistoryId(),
    at: new Date().toISOString(),
    surah,
    fromAyah,
    toAyah,
    mode,
    score: score.score,
    breakdown: {
      correct: score.correct,
      unclear: score.unclear,
      wrong: score.wrong,
      missed: score.missed,
      extra: score.extra,
      notAttempted: score.notAttempted,
      hints: score.hints,
      total: score.total,
    },
    incomplete: score.incomplete,
    mistakes,
  };
}

export default function RecitationClient() {
  const searchParams = useSearchParams();
  const initial = useState(() => parseInitialSelection(searchParams))[0];
  const { language } = useLanguage();
  const { t } = useTranslation();

  const [surahNumber, setSurahNumber] = useState(initial.surah);
  const [mode, setMode] = useState<"full" | "range">(initial.mode);
  const [fromAyah, setFromAyah] = useState(initial.from);
  const [toAyah, setToAyah] = useState(initial.to);
  const [stage, setStage] = useState<Stage>("setup");

  const [passage, setPassage] = useState<RecitationPassage | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [offlineProgress, setOfflineProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [preparingPassage, setPreparingPassage] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTitle, setSheetTitle] = useState("");
  const [sheetKeys, setSheetKeys] = useState<string[]>([]);
  const [sheetExtras, setSheetExtras] = useState<ExtraWord[]>([]);

  const [sessionState, dispatch] = useReducer(
    recitationReducer,
    createRecitationState([]),
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const failedStartRef = useRef(false);
  const stoppingRef = useRef(false);
  const historySavedRef = useRef(false);
  const liveSnapshotRef = useRef<{
    stage: Stage;
    passage: RecitationPassage | null;
    state: RecitationState;
    mode: "full" | "range";
    surah: number;
    fromAyah: number;
    toAyah: number;
  } | null>(null);

  const onWorkerEvent = useCallback((event: EngineEvent) => {
    dispatch({ type: "event", event });
  }, []);

  const onWorkerEnded = useCallback(() => {
    if (failedStartRef.current) {
      failedStartRef.current = false;
      setStage("setup");
      return;
    }
    dispatch({ type: "finalize" });
    setStage("result");
  }, []);

  const worker = useRecitationWorker({
    onEvent: onWorkerEvent,
    onEnded: onWorkerEnded,
  });
  const mic = useMicCapture();

  const selectedSurah = surahNames[surahNumber - 1];
  const surahName =
    language === "ar" ? selectedSurah.arTashkeel : selectedSurah.en;

  const ayahCount =
    mode === "full" ? selectedSurah.ayahs : toAyah - fromAyah + 1;
  const unit = ayahCountUnit(ayahCount, language);
  const summary =
    mode === "full"
      ? t("recitation.setup.fullSummary", {
          surah: surahName,
          ayahs: ayahCount,
          unit,
        })
      : t("recitation.setup.summary", {
          surah: surahName,
          from: fromAyah,
          to: toAyah,
          ayahs: ayahCount,
          unit,
        });

  useEffect(() => {
    liveSnapshotRef.current = {
      stage,
      passage,
      state: sessionState,
      mode,
      surah: surahNumber,
      fromAyah,
      toAyah,
    };
  }, [fromAyah, mode, passage, sessionState, stage, surahNumber, toAyah]);

  useEffect(() => {
    if (stage !== "result" || !passage || historySavedRef.current) return;
    historySavedRef.current = true;
    trackEvent("recitation_session_completed", {
      mode,
      surah: surahNumber,
    });
    addRecitationHistory(
      buildHistoryEntry({
        passage,
        state: finalizeRecitationState(sessionState),
        mode,
        surah: surahNumber,
        fromAyah,
        toAyah,
      }),
    );
  }, [fromAyah, mode, passage, sessionState, stage, surahNumber, toAyah]);

  useEffect(() => {
    const saveIncomplete = () => {
      const snapshot = liveSnapshotRef.current;
      if (
        !snapshot ||
        snapshot.stage !== "live" ||
        !snapshot.passage ||
        historySavedRef.current
      ) {
        return;
      }

      historySavedRef.current = true;
      const entry = buildHistoryEntry({
        passage: snapshot.passage,
        state: finalizeRecitationState(snapshot.state),
        mode: snapshot.mode,
        surah: snapshot.surah,
        fromAyah: snapshot.fromAyah,
        toAyah: snapshot.toAyah,
      });
      addRecitationHistory({ ...entry, incomplete: true });
    };

    const onPageHide = () => saveIncomplete();
    window.addEventListener("pagehide", onPageHide);

    return () => {
      saveIncomplete();
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  useEffect(() => {
    const stored = readString(DOWNLOADED_KEY, "0") === "1";
    setDownloaded(stored);
    setGuideOpen(readString(RECITATION_GUIDE_KEY, "1") !== "0");

    let cancelled = false;
    void checkRecitationOfflineReady()
      .then((ready) => {
        if (cancelled) return;
        if (ready !== stored) {
          setDownloaded(ready);
          writeString(DOWNLOADED_KEY, ready ? "1" : "0");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (worker.status !== "ready") return;
    let cancelled = false;
    void checkRecitationOfflineReady()
      .then((ready) => {
        if (cancelled || !ready) return;
        setDownloaded(true);
        writeString(DOWNLOADED_KEY, "1");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [worker.status]);

  useEffect(() => {
    if (stage !== "setup" || typeof window === "undefined") return;
    const params = new URLSearchParams({
      mode,
      surah: String(surahNumber),
    });
    if (mode === "range") {
      params.set("from", String(fromAyah));
      params.set("to", String(toAyah));
    }
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`,
    );
  }, [stage, mode, surahNumber, fromAyah, toAyah]);

  useEffect(() => {
    if (stage !== "live" || !mic.active) return;
    const timer = window.setInterval(
      () => setElapsed((current) => current + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [stage, mic.active]);

  const currentAyah =
    sessionState.current?.surah === surahNumber
      ? sessionState.current.ayah
      : null;
  const follow = useRecitationFollow({
    enabled: stage === "live" && mic.active,
    surah: surahNumber,
    currentAyah,
  });

  const bindings = useMemo<Map<number, LayoutWordBinding>>(
    () =>
      passage
        ? buildLayoutWordBindings(passage.verses)
        : new Map<number, LayoutWordBinding>(),
    [passage],
  );

  const expectedText = useMemo(
    () =>
      new Map(
        (passage?.expectedAyahs ?? []).flatMap((ayah) =>
          ayah.words.map((word) => [word.key, word.displayText] as const),
        ),
      ),
    [passage],
  );

  const handleSurahChange = useCallback((surah: number, ayah?: number) => {
    const next = surahNames[surah - 1];
    setSurahNumber(surah);
    if (ayah && ayah >= 1 && ayah <= next.ayahs) {
      setMode("range");
      setFromAyah(ayah);
      setToAyah(next.ayahs);
    } else {
      setMode("full");
      setFromAyah(1);
      setToAyah(next.ayahs);
    }
  }, []);

  const handleModeChange = useCallback(
    (nextMode: "full" | "range") => {
      setMode(nextMode);
      if (nextMode === "full") {
        setFromAyah(1);
        setToAyah(selectedSurah.ayahs);
      }
    },
    [selectedSurah.ayahs],
  );

  const handleFromChange = useCallback(
    (ayah: number) => {
      setFromAyah(ayah);
      if (ayah > toAyah) setToAyah(ayah);
    },
    [toAyah],
  );

  const handleToChange = useCallback(
    (ayah: number) => {
      setToAyah(ayah);
      if (ayah < fromAyah) setFromAyah(ayah);
    },
    [fromAyah],
  );

  const handleDownload = useCallback(async () => {
    setUiError(null);
    const hadModel = readString(DOWNLOADED_KEY, "0") === "1";
    try {
      await worker.init();
      await enableOfflineMode({ feature: "recitation" });
      setOfflineProgress({ completed: 0, total: 0 });
      await cacheRecitationOfflineData((progress) => {
        setOfflineProgress(progress);
      });
      setDownloaded(true);
      writeString(DOWNLOADED_KEY, "1");
      if (!hadModel) {
        trackEvent("recitation_model_downloaded", { source: "download_button" });
      }
    } catch {
      trackEvent("recitation_model_download_failed", { source: "download_button" });
      setUiError(t("recitation.setup.downloadFailed"));
    } finally {
      setOfflineProgress(null);
    }
  }, [worker, t]);

  const startSession = useCallback(async () => {
    setUiError(null);
    setPreparingPassage(true);
    historySavedRef.current = false;

    try {
      const hadModel = readString(DOWNLOADED_KEY, "0") === "1";
      if (worker.status !== "ready") {
        await worker.init();
        if (!hadModel) {
          setDownloaded(true);
          writeString(DOWNLOADED_KEY, "1");
          trackEvent("recitation_model_downloaded", { source: "session_start" });
        }
      }

      const loaded = await getRecitationPassage(surahNumber, fromAyah, toAyah);
      setPassage(loaded);
      dispatch({ type: "reset", expected: loaded.expectedAyahs });
      worker.start(surahNumber, fromAyah, toAyah);

      try {
        await mic.start(
          (samples, sampleRate) => worker.pushAudio(samples, sampleRate),
          () => {},
        );
      } catch (error) {
        failedStartRef.current = true;
        void worker.end().catch(() => {});
        throw error;
      }

      trackEvent("recitation_session_started", {
        mode,
        surah: surahNumber,
      });
      setElapsed(0);
      setStage("live");
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      setUiError(
        name === "NotAllowedError"
          ? t("recitation.errors.micDenied")
          : name === "NotFoundError"
            ? t("recitation.errors.micMissing")
            : name === "NotReadableError"
              ? t("recitation.errors.micFailed")
              : worker.status === "error"
                ? t("recitation.setup.downloadFailed")
                : t("recitation.setup.cantStart"),
      );
    } finally {
      setPreparingPassage(false);
    }
  }, [worker, mic, surahNumber, fromAyah, toAyah, t]);

  const handlePause = useCallback(async () => {
    if (!mic.active) return;
    try {
      await mic.stop();
    } catch {
      setUiError(t("recitation.errors.micFailed"));
    }
  }, [mic, t]);

  const handleResume = useCallback(async () => {
    if (mic.active) return;
    try {
      await mic.start(
        (samples, sampleRate) => worker.pushAudio(samples, sampleRate),
        () => {},
      );
    } catch {
      setUiError(t("recitation.errors.micFailed"));
    }
  }, [mic, t, worker]);

  const handleFinish = useCallback(async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    try {
      await mic.stop();
      await worker.end();
    } catch {
      setUiError(t("recitation.errors.worker"));
      dispatch({ type: "finalize" });
      setStage("result");
    } finally {
      stoppingRef.current = false;
    }
  }, [mic, worker, t]);

  const resetToSetup = useCallback(() => {
    setStage("setup");
    setPassage(null);
    dispatch({ type: "reset", expected: [] });
    setElapsed(0);
    setUiError(null);
    historySavedRef.current = false;
  }, []);

  const toggleGuide = useCallback(() => {
    setGuideOpen((current) => {
      const next = !current;
      writeString(RECITATION_GUIDE_KEY, next ? "1" : "0");
      return next;
    });
  }, []);

  const openSheet = useCallback(
    (keys: string[], ayah: number, extras: ExtraWord[] = []) => {
      setSheetKeys(keys);
      setSheetExtras(extras);
      setSheetTitle(
        t("readQuran.ayahWithNumber", {
          number: ayah,
        }),
      );
      setSheetOpen(true);
    },
    [t],
  );

  const handleWordActivate = useCallback(
    (word: QuranLayoutWord, partIndex?: number) => {
      const binding = bindings.get(word.id);
      const index = partIndex ?? 0;
      const expectedIndex = binding?.expectedIndices[index];
      if (!expectedIndex) return;

      const key = `${word.verse_key}:${expectedIndex}`;
      dispatch({ type: "reveal", key });
      openSheet([key], Number(word.verse_key.split(":")[1]));
    },
    [bindings, openSheet],
  );

  const handleExtraActivate = useCallback(
    (surah: number, ayah: number) => {
      const extras = sessionState.extras.filter(
        (extra) =>
          extra.location.surah === surah && extra.location.ayah === ayah,
      );
      openSheet([], ayah, extras);
    },
    [sessionState.extras, openSheet],
  );

  const handleHint = () => {
    const currentKey = sessionState.current
      ? wordKey(sessionState.current)
      : null;
    const fallback = sessionState.order.find(
      (key) => sessionState.words.get(key)?.status !== "correct",
    );
    const key =
      currentKey && sessionState.words.get(currentKey)?.status !== "correct"
        ? currentKey
        : fallback;
    if (key) dispatch({ type: "reveal", key });
  };

  const sheetWords: RecitationSheetWord[] = sheetKeys.flatMap((key) => {
    const word = sessionState.words.get(key);
    if (!word) return [];
    return [
      {
        key,
        text: expectedText.get(key) ?? "",
        status: word.status,
        revealed: word.revealed,
      },
    ];
  });

  return (
    <PageShell
      width="content"
      className={stage === "live" ? "pb-40" : undefined}
    >
      <PageHeader
        title={t("recitation.title")}
        subtitle={stage === "setup" ? t("recitation.subtitle") : summary}
        className={stage === "live" ? "sr-only" : undefined}
      />

      {stage === "setup" ? (
        <div className="space-y-5">
          <RecitationSetup
            surahNumber={surahNumber}
            mode={mode}
            fromAyah={fromAyah}
            toAyah={toAyah}
            summary={summary}
            workerStatus={worker.status}
            progress={worker.progress}
            downloaded={downloaded}
            preparingPassage={preparingPassage}
            offlineProgress={offlineProgress}
            error={
              uiError ??
              (worker.status === "error"
                ? t("recitation.setup.downloadFailed")
                : null)
            }
            onSurahChange={handleSurahChange}
            onModeChange={handleModeChange}
            onFromChange={handleFromChange}
            onToChange={handleToChange}
            onDownload={handleDownload}
            onLaunch={() => void startSession()}
          />
          <RecitationLegend open={guideOpen} onToggle={toggleGuide} />
        </div>
      ) : null}

      {stage === "live" && passage ? (
        <>
          <RecitationControls
            summary={summary}
            elapsed={elapsed}
            paused={!mic.active}
            follow={follow.follow}
            onResumeFollow={follow.resume}
            onPause={() => void handlePause()}
            onResume={() => void handleResume()}
            onFinish={() => void handleFinish()}
            onHint={handleHint}
            onGuide={() => setHelpOpen(true)}
          />
          <RecitationPageView
            passage={passage}
            mode={mode}
            state={sessionState}
            initialAyah={fromAyah}
            containerRef={containerRef}
            onWordActivate={handleWordActivate}
            onExtraActivate={handleExtraActivate}
          />
        </>
      ) : null}

      {stage === "result" && passage ? (
        <ResultSummary
          passage={passage}
          state={sessionState}
          onRetry={resetToSetup}
          onChange={resetToSetup}
        />
      ) : null}

      <MistakeSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={sheetTitle}
        words={sheetWords}
        extras={sheetExtras}
        onReveal={(key) => dispatch({ type: "reveal", key })}
      />

      <BottomSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={t("recitation.legend.title")}
        closeLabel={t("common.close")}
      >
        <RecitationLegend open showToggle={false} />
      </BottomSheet>
    </PageShell>
  );
}
