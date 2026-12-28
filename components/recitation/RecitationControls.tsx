"use client";

import { useSyncExternalStore } from "react";
import {
  IconArrowUp,
  IconEye,
  IconPlayerPause,
  IconPlayerPlay,
  IconCheck,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";
import { RECITATION_WAVEFORM_BARS } from "@/lib/recitation/constants";

interface RecitationControlsProps {
  summary: string;
  elapsed: number;
  /** True after the user has started the microphone at least once. */
  started: boolean;
  /** True while microphone capture is active. */
  recording: boolean;
  starting?: boolean;
  follow: boolean;
  onStart: () => void;
  onResumeFollow: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
  onHint: () => void;
  waveformSubscribe?: (listener: () => void) => () => void;
  waveformGet?: () => readonly number[];
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

const noopSubscribe = () => () => {};
const emptyWaveform: readonly number[] = Array.from(
  { length: RECITATION_WAVEFORM_BARS },
  () => 0,
);
const getEmptyWaveform = () => emptyWaveform;

function MicWaveform({
  recording,
  subscribe,
  getSnapshot,
  label,
}: {
  recording: boolean;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly number[];
  label: string;
}) {
  const waveform = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getEmptyWaveform,
  );

  return (
    <span
      role="img"
      aria-label={label}
      data-testid="recitation-mic-waveform"
      className="relative flex h-10 w-full items-center justify-between gap-px"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-primary/20"
      />
      {Array.from({ length: RECITATION_WAVEFORM_BARS }, (_, index) => {
        const value = Math.max(0, Math.min(1, waveform[index] ?? 0));
        // Treat microphone noise floor as silence so idle/start collapses to
        // a near-flat horizontal line, then expand speech into clear peaks.
        const voiced = Math.max(0, (value - 0.015) / 0.985);
        const amplitude = Math.pow(voiced, 0.35);
        const height =
          recording && amplitude > 0
            ? `${Math.round(2 + amplitude * 98)}%`
            : "1px";
        const progress =
          index / Math.max(1, RECITATION_WAVEFORM_BARS - 1);
        const opacity =
          recording && amplitude > 0 ? 0.35 + progress * 0.65 : 0.3;

        return (
          <span
            key={index}
            aria-hidden="true"
            className="relative min-w-px max-w-1 flex-1 rounded-full bg-primary transition-[height] duration-75 ease-out"
            style={{
              height,
              opacity,
            }}
          />
        );
      })}
    </span>
  );
}

export function RecitationControls({
  summary,
  elapsed,
  started,
  recording,
  starting = false,
  follow,
  onStart,
  onResumeFollow,
  onPause,
  onResume,
  onFinish,
  onHint,
  waveformSubscribe = noopSubscribe,
  waveformGet = getEmptyWaveform,
}: RecitationControlsProps) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+0.75rem)] z-40 px-3">
      <div className="surface-card mx-auto max-w-3xl space-y-2 px-3 py-2.5 shadow-2xl shadow-primary/10 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 flex-1 break-words text-sm font-bold leading-6 text-foreground">
            {summary}
          </p>
          <span className="shrink-0 font-mono text-sm font-semibold leading-6 tabular-nums text-foreground">
            {formatTime(elapsed)}
          </span>
        </div>

        <MicWaveform
          recording={recording}
          subscribe={waveformSubscribe}
          getSnapshot={waveformGet}
          label={t("recitation.live.micLevel")}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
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
          <div className="flex shrink-0 items-center gap-2">
            {!started ? (
              <Button
                size="md"
                onClick={onStart}
                disabled={starting}
                className="recitation-start-highlight min-h-10 px-4 ring-2 ring-primary/40 ring-offset-2 ring-offset-background"
              >
                <AppIcon icon={IconPlayerPlay} className="text-sm" />
                {starting
                  ? t("recitation.live.startingMic")
                  : t("recitation.setup.start")}
              </Button>
            ) : (
              <>
                {!recording ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onResume}
                    disabled={starting}
                  >
                    <AppIcon icon={IconPlayerPlay} className="text-sm" />
                    {starting
                      ? t("recitation.live.startingMic")
                      : t("recitation.live.resume")}
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={onPause}>
                    <AppIcon icon={IconPlayerPause} className="text-sm" />
                    {t("recitation.live.pause")}
                  </Button>
                )}
                <Button size="sm" onClick={onFinish} disabled={starting}>
                  <AppIcon icon={IconCheck} className="text-sm" />
                  {t("recitation.live.finish")}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
