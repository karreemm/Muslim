"use client";

import { PronunciationNoteLabel } from "@/components/recitation/PronunciationNoteLabel";
import { WordAudioButton } from "@/components/recitation/WordAudioButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { WordAudioController } from "@/hooks/recitation/useWordAudio";
import type { RecitationPassage } from "@/lib/recitation/data/recitationPassage";
import type { RecitationState } from "@/lib/recitation/engine/tilawaReducer";
import {
  confirmedPronunciationNoteKeys,
  confirmedPronunciationNotesForWord,
  effectiveWordStatus,
} from "@/lib/recitation/matching/pronunciation";
import { scoreRecitation } from "@/lib/recitation/matching/score";
import type { WordStatus } from "@/lib/recitation/matching/status";

function statusLabel(status: WordStatus, t: (key: string) => string) {
  if (status === "wrong") return t("recitation.result.wrong");
  if (status === "missed") return t("recitation.result.missed");
  if (status === "unclear") return t("recitation.result.unclear");
  return t("recitation.result.correct");
}

interface ResultSummaryProps {
  passage: RecitationPassage;
  state: RecitationState;
  onRetry: () => void;
  onChange: () => void;
  wordAudio?: Pick<WordAudioController, "activeKey" | "status" | "errorKey">;
  onPlayWordAudio?: (key: string) => void;
  onStopWordAudio?: () => void;
}

export function ResultSummary({
  passage,
  state,
  onRetry,
  onChange,
  wordAudio,
  onPlayWordAudio,
  onStopWordAudio,
}: ResultSummaryProps) {
  const { t, language } = useTranslation();
  const numberFormat = new Intl.NumberFormat(
    language === "ar" ? "ar-EG" : "en-US",
  );
  const score = scoreRecitation(state);
  const expectedText = new Map(
    passage.expectedAyahs.flatMap((ayah) =>
      ayah.words.map((word) => [word.key, word.displayText] as const),
    ),
  );

  const noteKeys = confirmedPronunciationNoteKeys(state.pronunciationNotes);
  const review = [...state.words.entries()]
    .map(([key, word]) => ({
      key,
      ayah: Number(key.split(":")[1]) || 0,
      status: effectiveWordStatus(word.status, noteKeys.has(key)),
      text: expectedText.get(key) ?? "",
      notes: confirmedPronunciationNotesForWord(
        state.pronunciationNotes,
        key,
      ),
    }))
    .filter((item) =>
      ["wrong", "missed", "unclear"].includes(item.status),
    );

  const breakdown = [
    ["correct", score.correct],
    ["unclear", score.unclear],
    ["wrong", score.wrong],
    ["missed", score.missed],
    ["extra", score.extra],
    ["notAttempted", score.notAttempted],
    ["hints", score.hints],
  ] as const;

  return (
    <div className="space-y-5">
      <section className="surface-card card-pad text-center">
        <p className="type-metric text-primary">
          {score.score === null
            ? t("recitation.result.noWords")
            : `${score.score}%`}
        </p>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          {t("recitation.result.wordAccuracy")}
        </p>
        {score.noMistakes &&
        score.score === 100 &&
        score.attemptedWords > 0 ? (
          <p className="mt-2 text-sm font-semibold text-success">
            {t("recitation.result.noMistakes")}
          </p>
        ) : null}
        {score.incomplete ? (
          <p className="mt-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-foreground">
            {t("recitation.result.incomplete", {
              attempted: score.attemptedWords,
              total: score.total,
            })}
          </p>
        ) : null}
      </section>

      <section className="surface-card card-pad">
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {breakdown.map(([key, value]) => (
            <div
              key={key}
              className="rounded-xl border border-border/60 bg-secondary/20 px-3 py-2"
            >
              <p className="text-xs text-muted-foreground">
                {t(`recitation.result.${key}`)}
              </p>
              <p className="text-lg font-bold text-foreground">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card card-pad space-y-3">
        <h2 className="type-card">
          {t("recitation.result.mistakes")}
        </h2>
        {review.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("recitation.result.none")}
          </p>
        ) : (
          <ul className="space-y-2">
            {review.map((item) => (
              <li
                key={item.key}
                className="rounded-lg border border-border/40 bg-background/70 px-3 py-2"
              >
                <div
                  className={cn(
                    "flex items-center justify-between gap-3",
                    language === "en" && "flex-row-reverse",
                  )}
                >
                  <p
                    className="quran-text min-w-0 flex-1 truncate text-lg text-foreground sm:text-xl"
                    dir="rtl"
                  >
                    {item.text}
                  </p>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs">
                    <span
                      className={cn(
                        "font-semibold",
                        item.status === "unclear"
                          ? "text-info"
                          : "text-destructive",
                      )}
                    >
                      {statusLabel(item.status, t)}
                    </span>
                    <span className="text-muted-foreground" aria-hidden="true">
                      /
                    </span>
                    <span className="text-muted-foreground">
                      {t("recitation.history.mistakeAyahLabel")}:
                    </span>
                    <span className="font-mono text-sm font-semibold text-muted-foreground">
                      {numberFormat.format(item.ayah)}
                    </span>
                    {wordAudio && onPlayWordAudio && onStopWordAudio ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="mx-0.5 h-4 w-px bg-border"
                        />
                        <WordAudioButton
                          wordKey={item.key}
                          audio={wordAudio}
                          onPlay={onPlayWordAudio}
                          onStop={onStopWordAudio}
                          compact
                        />
                      </>
                    ) : null}
                  </span>
                </div>
                {item.notes.length > 0 ? (
                  <div className="mt-2 border-t border-border/60 pt-2">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {t("recitation.pronunciation.title")}
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 ps-4 text-xs text-foreground">
                      {item.notes.map((note) => (
                        <li key={note.id}>
                          <PronunciationNoteLabel note={note} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {state.extras.length > 0 ? (
          <div className="space-y-2">
            <h3 className="type-card">
              {t("recitation.live.extras")}
            </h3>
            {state.extras.map((extra) => (
              <p
                key={extra.id}
                className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {t("recitation.live.extraNear", {
                  surah: extra.location.surah,
                  ayah: extra.location.ayah,
                })}
              </p>
            ))}
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetry}>{t("recitation.result.retry")}</Button>
        <Button variant="outline" onClick={onChange}>
          {t("recitation.result.change")}
        </Button>
      </div>
    </div>
  );
}
