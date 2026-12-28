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
import { useWordAudio } from "@/hooks/recitation/useWordAudio";
import { surahNames } from "@/constants/quranData";
import {
  RECITATION_AUTO_FINISH_SETTLE_MS,
  RECITATION_AUTO_FINISH_SILENCE_MS,
  RECITATION_GUIDE_KEY,
  RECITATION_SOUND_LEVEL_THRESHOLD,
} from "@/lib/recitation/constants";
import { enableOfflineMode } from "@/lib/offline/serviceWorker";
import {
  cacheRecitationOfflineData,
  checkRecitationOfflineReady,
} from "@/lib/recitation/offline";
import { isFinalWordComplete } from "@/lib/recitation/autoFinish";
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
  type RecitationHistoryPronunciationNote,
} from "@/lib/recitation/history";
import {
  confirmedPronunciationNoteKeys,
  confirmedPronunciationNotes,
  confirmedPronunciationNotesForWord,
  effectiveWordStatus,
} from "@/lib/recitation/matching/pronunciation";
import { wordKey } from "@/lib/recitation/matching/status";
import { scoreRecitation } from "@/lib/recitation/matching/score";
import type { QuranLayoutWord } from "@/lib/quranLayout/types";
import { readString, STORAGE_KEYS, writeString } from "@/lib/storage";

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

function microphoneErrorKey(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError") return "recitation.errors.micDenied";
  if (name === "NotFoundError") return "recitation.errors.micMissing";
  if (name === "NotReadableError") return "recitation.errors.micFailed";
  return "recitation.errors.micFailed";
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
  const noteKeys = confirmedPronunciationNoteKeys(state.pronunciationNotes);
  for (const [key, word] of state.words) {
    const status = effectiveWordStatus(word.status, noteKeys.has(key));
    if (!["wrong", "missed", "unclear"].includes(status)) continue;
    const [, ayah, index] = key.split(":").map(Number);
    mistakes.push({
      key,
      ayah,
      index,
      type: status as "wrong" | "missed" | "unclear",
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

  const pronunciationNotes: RecitationHistoryPronunciationNote[] =
    confirmedPronunciationNotes(state.pronunciationNotes).map((note) => {
      const [, ayah, index] = note.key.split(":").map(Number);
      return {
        key: note.key,
        ayah,
        index,
        errorClass: note.errorClass,
        ...(expectedText.has(note.key)
          ? { expectedText: expectedText.get(note.key) }
          : {}),
        ...(note.expected !== undefined ? { expected: note.expected } : {}),
        ...(note.observed !== undefined ? { observed: note.observed } : {}),
        ...(note.madd ? { madd: note.madd } : {}),
      };
    });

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
    pronunciationNotes,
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
  const [downloaded, setDownloaded] = useState(false);
  const [offlineProgress, setOfflineProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [preparingPassage, setPreparingPassage] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [pronunciationEnabled, setPronunciationEnabled] = useState(true);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [startingMic, setStartingMic] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTitle, setSheetTitle] = useState("");
  const [sheetKeys, setSheetKeys] = useState<string[]>([]);
  const [sheetExtras, setSheetExtras] = useState<ExtraWord[]>([]);

  const [sessionState, dispatch] = useReducer(
    recitationReducer,
    createRecitationState([]),
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startingMicRef = useRef(false);
  const stoppingRef = useRef(false);
  const historySavedRef = useRef(false);
  const lastSoundAtRef = useRef(0);
  const finishRef = useRef<() => Promise<void>>(async () => {});
  const liveSnapshotRef = useRef<{
    stage: Stage;
    passage: RecitationPassage | null;
    state: RecitationState;
    mode: "full" | "range";
    surah: number;
    fromAyah: number;
    toAyah: number;
  } | null>(null);

  const wordAudio = useWordAudio();
  const {
    activeKey: wordAudioActiveKey,
    status: wordAudioStatus,
    errorKey: wordAudioErrorKey,
    play: playWordAudio,
    stop: stopWordAudio,
  } = wordAudio;

  const onWorkerEvent = useCallback((event: EngineEvent) => {
    dispatch({ type: "event", event });
  }, []);

  const onWorkerEnded = useCallback(() => {
    stopWordAudio();
    dispatch({ type: "finalize" });
    setSessionStarted(false);
    setStartingMic(false);
    startingMicRef.current = false;
    setStage("result");
  }, [stopWordAudio]);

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
    setPronunciationEnabled(
      readString(STORAGE_KEYS.recitationPronunciation, "1") !== "0",
    );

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
    if (
      worker.status === "error" &&
      stage === "live" &&
      !stoppingRef.current
    ) {
      setUiError(t("recitation.errors.worker"));
    }
  }, [stage, t, worker.status]);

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
    // Keep one continuous busy/progress state from the model download through
    // service-worker priming and offline asset caching, so the bar never
    // disappears and reappears between phases.
    setOfflineProgress({ completed: 0, total: 0 });
    try {
      await worker.init();
      await enableOfflineMode({ feature: "recitation" });
      await cacheRecitationOfflineData((progress) => {
        setOfflineProgress(progress);
      });
      setDownloaded(true);
      writeString(DOWNLOADED_KEY, "1");
    } catch {
      setUiError(t("recitation.setup.downloadFailed"));
    } finally {
      setOfflineProgress(null);
    }
  }, [worker, t]);

  const handlePronunciationChange = useCallback((enabled: boolean) => {
    setPronunciationEnabled(enabled);
    writeString(
      STORAGE_KEYS.recitationPronunciation,
      enabled ? "1" : "0",
    );
  }, []);

  const startSession = useCallback(async () => {
    stopWordAudio();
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
        }
      }

      const loaded = await getRecitationPassage(surahNumber, fromAyah, toAyah);
      setPassage(loaded);
      dispatch({ type: "reset", expected: loaded.expectedAyahs });
      worker.start(
        surahNumber,
        fromAyah,
        toAyah,
        pronunciationEnabled,
      );

      // Enter the live mushaf ready to go. The microphone stays off until the
      // user taps the highlighted Start button in the bottom bar.
      setSessionStarted(false);
      setStartingMic(false);
      startingMicRef.current = false;
      setElapsed(0);
      setStage("live");
    } catch {
      setUiError(
        worker.status === "error"
          ? t("recitation.setup.downloadFailed")
          : t("recitation.setup.cantStart"),
      );
    } finally {
      setPreparingPassage(false);
    }
  }, [
    worker,
    surahNumber,
    fromAyah,
    toAyah,
    pronunciationEnabled,
    stopWordAudio,
    t,
  ]);

  const handleMicLevel = useCallback((level: number) => {
    if (level >= RECITATION_SOUND_LEVEL_THRESHOLD) {
      lastSoundAtRef.current = Date.now();
    }
  }, []);

  const handleStart = useCallback(async () => {
    if (mic.active || startingMicRef.current) return;
    stopWordAudio();
    startingMicRef.current = true;
    setStartingMic(true);
    setUiError(null);

    try {
      await mic.start(
        (samples, sampleRate) => worker.pushAudio(samples, sampleRate),
        handleMicLevel,
      );
      lastSoundAtRef.current = Date.now();
      setSessionStarted(true);
      setElapsed(0);
    } catch (error) {
      setUiError(t(microphoneErrorKey(error)));
    } finally {
      startingMicRef.current = false;
      setStartingMic(false);
    }
  }, [handleMicLevel, mic, stopWordAudio, worker, t]);

  const handlePause = useCallback(async () => {
    if (!mic.active) return;
    try {
      await mic.stop();
    } catch {
      setUiError(t("recitation.errors.micFailed"));
    }
  }, [mic, t]);

  const handleResume = useCallback(async () => {
    if (mic.active || startingMicRef.current) return;
    stopWordAudio();
    startingMicRef.current = true;
    setStartingMic(true);
    setUiError(null);

    try {
      await mic.start(
        (samples, sampleRate) => worker.pushAudio(samples, sampleRate),
        handleMicLevel,
      );
      lastSoundAtRef.current = Date.now();
      setSessionStarted(true);
    } catch (error) {
      setUiError(t(microphoneErrorKey(error)));
    } finally {
      startingMicRef.current = false;
      setStartingMic(false);
    }
  }, [handleMicLevel, mic, stopWordAudio, worker, t]);

  const handlePlayWordAudio = useCallback(
    (key: string) => {
      if (mic.active) {
        void mic.stop().catch(() => {
          setUiError(t("recitation.errors.micFailed"));
        });
      }
      playWordAudio(key);
    },
    [mic, playWordAudio, t],
  );

  const handleFinish = useCallback(async () => {
    if (stoppingRef.current || startingMicRef.current) return;
    stopWordAudio();
    stoppingRef.current = true;
    try {
      try {
        await mic.stop();
      } catch {
        // Still end the worker session so buffered audio is flushed.
      }
      await worker.end();
    } catch {
      setUiError(t("recitation.errors.worker"));
      dispatch({ type: "finalize" });
      setSessionStarted(false);
      setStage("result");
    } finally {
      stoppingRef.current = false;
    }
  }, [mic, stopWordAudio, worker, t]);

  useEffect(() => {
    finishRef.current = handleFinish;
  }, [handleFinish]);

  const autoFinishReady =
    stage === "live" &&
    sessionStarted &&
    mic.active &&
    isFinalWordComplete(sessionState);

  useEffect(() => {
    if (!autoFinishReady) return;
    const readyAt = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const settled =
        now - readyAt >= RECITATION_AUTO_FINISH_SETTLE_MS;
      const silent =
        now - lastSoundAtRef.current >=
        RECITATION_AUTO_FINISH_SILENCE_MS;
      if (!settled || !silent) return;
      window.clearInterval(interval);
      void finishRef.current();
    }, 100);
    return () => window.clearInterval(interval);
  }, [autoFinishReady]);

  const resetToSetup = useCallback(() => {
    stopWordAudio();
    setStage("setup");
    setPassage(null);
    dispatch({ type: "reset", expected: [] });
    setElapsed(0);
    setSessionStarted(false);
    setStartingMic(false);
    startingMicRef.current = false;
    setUiError(null);
    historySavedRef.current = false;
  }, [stopWordAudio]);

  const toggleGuide = useCallback(() => {
    setGuideOpen((current) => {
      const next = !current;
      writeString(RECITATION_GUIDE_KEY, next ? "1" : "0");
      return next;
    });
  }, []);

  const openSheet = useCallback(
    (keys: string[], ayah: number, extras: ExtraWord[] = []) => {
      stopWordAudio();
      setSheetKeys(keys);
      setSheetExtras(extras);
      setSheetTitle(
        t("readQuran.ayahWithNumber", {
          number: ayah,
        }),
      );
      setSheetOpen(true);
    },
    [stopWordAudio, t],
  );

  const closeSheet = useCallback(() => {
    stopWordAudio();
    setSheetOpen(false);
  }, [stopWordAudio]);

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

  const hintNoteKeys = confirmedPronunciationNoteKeys(
    sessionState.pronunciationNotes,
  );
  const effectiveStatus = (key: string) => {
    const word = sessionState.words.get(key);
    if (!word) return "pending";
    return effectiveWordStatus(word.status, hintNoteKeys.has(key));
  };

  const handleHint = () => {
    const currentKey = sessionState.current
      ? wordKey(sessionState.current)
      : null;
    const fallback = sessionState.order.find(
      (key) => effectiveStatus(key) !== "correct",
    );
    const key =
      currentKey && effectiveStatus(currentKey) !== "correct"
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
        status: effectiveStatus(key),
        revealed: word.revealed,
        pronunciationNotes: confirmedPronunciationNotesForWord(
          sessionState.pronunciationNotes,
          key,
        ),
      },
    ];
  });

  return (
    <PageShell
      width="content"
      className={stage === "live" ? "pb-60" : undefined}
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
            pronunciationEnabled={pronunciationEnabled}
            onPronunciationChange={handlePronunciationChange}
          />
          <RecitationLegend open={guideOpen} onToggle={toggleGuide} />
        </div>
      ) : null}

      {stage === "live" && passage ? (
        <>
          {uiError ? (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {uiError}
            </p>
          ) : null}
          <RecitationControls
            summary={summary}
            elapsed={elapsed}
            started={sessionStarted}
            recording={mic.active}
            starting={startingMic}
            follow={follow.follow}
            onStart={() => void handleStart()}
            onResumeFollow={follow.resume}
            onPause={() => void handlePause()}
            onResume={() => void handleResume()}
            onFinish={() => void handleFinish()}
            onHint={handleHint}
            waveformSubscribe={mic.subscribeWaveform}
            waveformGet={mic.getWaveformSnapshot}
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
          wordAudio={{
            activeKey: wordAudioActiveKey,
            status: wordAudioStatus,
            errorKey: wordAudioErrorKey,
          }}
          onPlayWordAudio={handlePlayWordAudio}
          onStopWordAudio={stopWordAudio}
        />
      ) : null}

      <MistakeSheet
        open={sheetOpen}
        onClose={closeSheet}
        title={sheetTitle}
        words={sheetWords}
        extras={sheetExtras}
        wordAudio={{
          activeKey: wordAudioActiveKey,
          status: wordAudioStatus,
          errorKey: wordAudioErrorKey,
        }}
        onPlayWordAudio={handlePlayWordAudio}
        onStopWordAudio={stopWordAudio}
        onReveal={(key) => dispatch({ type: "reveal", key })}
      />

    </PageShell>
  );
}
