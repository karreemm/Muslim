"use client";

import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { PronunciationNoteLabel } from "@/components/recitation/PronunciationNoteLabel";
import { WordAudioButton } from "@/components/recitation/WordAudioButton";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { WordAudioController } from "@/hooks/recitation/useWordAudio";
import type { ExtraWord } from "@/lib/recitation/engine/tilawaReducer";
import type { PronunciationNote } from "@/lib/recitation/matching/pronunciation";
import type { WordStatus } from "@/lib/recitation/matching/status";

export interface RecitationSheetWord {
  key: string;
  text: string;
  status: WordStatus;
  revealed: boolean;
  pronunciationNotes?: PronunciationNote[];
}

interface MistakeSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  words: RecitationSheetWord[];
  extras?: ExtraWord[];
  onReveal: (key: string) => void;
  wordAudio?: Pick<WordAudioController, "activeKey" | "status" | "errorKey">;
  onPlayWordAudio?: (key: string) => void;
  onStopWordAudio?: () => void;
}

function statusLabel(status: WordStatus, t: (key: string) => string) {
  if (status === "wrong") return t("recitation.result.wrong");
  if (status === "missed") return t("recitation.result.missed");
  if (status === "unclear") return t("recitation.result.unclear");
  if (status === "correct") return t("recitation.result.correct");
  return "";
}

function statusClass(status: WordStatus) {
  if (status === "wrong" || status === "missed") return "text-destructive";
  if (status === "unclear") return "text-info";
  if (status === "correct") return "text-foreground";
  return "text-muted-foreground";
}

export function MistakeSheet({
  open,
  onClose,
  title,
  words,
  extras = [],
  onReveal,
  wordAudio,
  onPlayWordAudio,
  onStopWordAudio,
}: MistakeSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={t("common.close")}
    >
      <div className="space-y-3 pb-4">
        {words.length === 0 && extras.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("recitation.result.none")}
          </p>
        ) : null}

        {words.map((word) => (
          <div
            key={word.key}
            className="rounded-xl border border-border/60 bg-background p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {statusLabel(word.status, t)}
              </span>
              {wordAudio && onPlayWordAudio && onStopWordAudio ? (
                <WordAudioButton
                  wordKey={word.key}
                  audio={wordAudio}
                  onPlay={onPlayWordAudio}
                  onStop={onStopWordAudio}
                />
              ) : null}
            </div>
            <p
              className={`mt-2 text-xl leading-relaxed ${statusClass(word.status)}`}
              dir="rtl"
            >
              {word.revealed ? word.text : "•••"}
            </p>
            {!word.revealed ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => onReveal(word.key)}
              >
                {t("recitation.live.showWord")}
              </Button>
            ) : null}
            {word.status === "unclear" ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("recitation.live.unclear")}
              </p>
            ) : null}
            {word.status === "wrong" || word.status === "missed" ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("recitation.live.wrong")}
              </p>
            ) : null}
            {word.pronunciationNotes && word.pronunciationNotes.length > 0 ? (
              <div className="mt-3 rounded-xl border border-border/60 bg-secondary/20 p-3">
                <p className="text-xs font-semibold text-foreground">
                  {t("recitation.pronunciation.title")}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 ps-4 text-xs text-foreground">
                  {word.pronunciationNotes.map((note) => (
                    <li key={note.id}>
                      <PronunciationNoteLabel note={note} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ))}

        {extras.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-foreground">
              {t("recitation.live.extras")}
            </h3>
            {extras.map((extra) => (
              <div
                key={extra.id}
                className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <p>
                  {t("recitation.live.extraNear", {
                    surah: extra.location.surah,
                    ayah: extra.location.ayah,
                  })}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
