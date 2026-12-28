"use client";

import { IconPlayerStop, IconVolume } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";
import type {
  WordAudioController,
  WordAudioStatus,
} from "@/hooks/recitation/useWordAudio";

interface WordAudioButtonProps {
  wordKey: string;
  audio: Pick<WordAudioController, "activeKey" | "status" | "errorKey">;
  onPlay: (key: string) => void;
  onStop: () => void;
  compact?: boolean;
}

export function WordAudioButton({
  wordKey,
  audio,
  onPlay,
  onStop,
  compact = false,
}: WordAudioButtonProps) {
  const { t } = useTranslation();
  const state: WordAudioStatus =
    audio.activeKey === wordKey
      ? audio.status
      : audio.errorKey === wordKey
        ? "error"
        : "idle";
  const isActive = state === "loading" || state === "playing";
  const label =
    state === "loading"
      ? t("recitation.wordAudio.loading")
      : state === "playing"
        ? t("recitation.wordAudio.stop")
        : t("recitation.wordAudio.listen");

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Button
        variant="outline"
        size="sm"
        aria-label={label}
        aria-pressed={isActive}
        title={label}
        onClick={() => (isActive ? onStop() : onPlay(wordKey))}
      >
        {state === "loading" ? (
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : (
          <AppIcon
            icon={state === "playing" ? IconPlayerStop : IconVolume}
            className="text-sm"
          />
        )}
        <span className={compact ? "sr-only" : undefined}>{label}</span>
      </Button>
      {state === "error" ? (
        <span role="status" className="text-xs text-destructive">
          {t("recitation.wordAudio.unavailable")}
        </span>
      ) : null}
    </span>
  );
}
