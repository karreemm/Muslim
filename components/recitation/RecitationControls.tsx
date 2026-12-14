"use client";

import {
  IconArrowUp,
  IconEye,
  IconHelpCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconCheck,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";

interface RecitationControlsProps {
  summary: string;
  elapsed: number;
  paused: boolean;
  follow: boolean;
  onResumeFollow: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onHint: () => void;
  onGuide: () => void;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function RecitationControls({
  summary,
  elapsed,
  paused,
  follow,
  onResumeFollow,
  onPause,
  onResume,
  onFinish,
  onHint,
  onGuide,
}: RecitationControlsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="surface-card sticky top-2 z-30 mb-4 px-3 py-2.5 shadow-lg shadow-primary/5 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-bold text-foreground">
            {summary}
          </p>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {formatTime(elapsed)}
            </span>
            <button
              type="button"
              onClick={onGuide}
              aria-label={t("recitation.live.guide")}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-primary"
            >
              <AppIcon icon={IconHelpCircle} className="text-lg" />
            </button>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.75rem)] z-40 px-3">
        <div className="surface-card mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 shadow-2xl shadow-primary/10 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onHint}>
              <AppIcon icon={IconEye} className="text-sm" />
              <span className="hidden sm:inline">
                {t("recitation.live.showNext")}
              </span>
            </Button>
            {!follow ? (
              <Button variant="secondary" size="sm" onClick={onResumeFollow}>
                <AppIcon icon={IconArrowUp} className="text-sm" />
                <span className="hidden sm:inline">
                  {t("recitation.live.backToCurrent")}
                </span>
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {paused ? (
              <Button variant="secondary" size="sm" onClick={onResume}>
                <AppIcon icon={IconPlayerPlay} className="text-sm" />
                {t("recitation.live.resume")}
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={onPause}>
                <AppIcon icon={IconPlayerPause} className="text-sm" />
                {t("recitation.live.pause")}
              </Button>
            )}
            <Button size="sm" onClick={onFinish}>
              <AppIcon icon={IconCheck} className="text-sm" />
              {t("recitation.live.finish")}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
