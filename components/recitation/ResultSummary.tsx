"use client";

import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { RecitationPassage } from "@/lib/recitation/data/recitationPassage";
import type { RecitationState } from "@/lib/recitation/engine/tilawaReducer";
import { scoreRecitation } from "@/lib/recitation/matching/score";
import type { WordStatus } from "@/lib/recitation/matching/status";

interface ResultSummaryProps {
  passage: RecitationPassage;
  state: RecitationState;
  onRetry: () => void;
  onChange: () => void;
}

function statusLabel(status: WordStatus, t: (key: string) => string) {
  if (status === "wrong") return t("recitation.result.wrong");
  if (status === "missed") return t("recitation.result.missed");
  if (status === "unclear") return t("recitation.result.unclear");
  return t("recitation.result.correct");
}

export function ResultSummary({
  passage,
  state,
  onRetry,
  onChange,
}: ResultSummaryProps) {
  const { t } = useTranslation();
  const score = scoreRecitation(state);
  const expectedText = new Map(
    passage.expectedAyahs.flatMap((ayah) =>
      ayah.words.map((word) => [word.key, word.displayText] as const),
    ),
  );

  const review = [...state.words.entries()]
    .filter(([, word]) =>
      ["wrong", "missed", "unclear"].includes(word.status),
    )
    .map(([key, word]) => ({
      key,
      status: word.status,
      text: expectedText.get(key) ?? "",
    }));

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
        <p className="text-5xl font-bold tracking-tight text-primary">
          {score.score === null
            ? t("recitation.result.noWords")
            : `${score.score}%`}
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
        <h2 className="text-base font-bold text-foreground">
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
                className="rounded-xl border border-border/60 bg-background px-3 py-2"
              >
                <span className="text-xs font-semibold text-muted-foreground">
                  {statusLabel(item.status, t)}
                </span>
                <p className="mt-1 text-lg leading-relaxed text-foreground" dir="rtl">
                  {item.text}
                </p>
              </li>
            ))}
          </ul>
        )}

        {state.extras.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-foreground">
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
