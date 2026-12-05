"use client";

import {
  IconDotsVertical,
  IconLoader2,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconX,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import PlayerIconButton from "@/components/general/PlayerIconButton";
import SkipIcon from "@/components/general/audio-player/SkipIcon";

export interface PlayerTransportButton {
  onClick: () => void;
  disabled?: boolean;
  tooltip: string;
}

export interface PlayerMobileControlsProps {
  onToggle: () => void;
  isPlaying: boolean;
  isBuffering?: boolean;
  playTooltip: string;
  optionsTooltip?: string;
  onOptions?: () => void;
  close?: { onClick: () => void; tooltip: string };
  previous?: PlayerTransportButton;
  next?: PlayerTransportButton;
  back15?: PlayerTransportButton;
  forward15?: PlayerTransportButton;
}

/**
 * Shared mobile transport cluster: close, previous/next or ±15 s, play, and an
 * optional three-dots menu. Every mode renders the same order and sizes; the
 * menu is omitted when a source has no extra actions (radio).
 */
export default function PlayerMobileControls({
  onToggle,
  isPlaying,
  isBuffering = false,
  playTooltip,
  optionsTooltip,
  onOptions,
  close,
  previous,
  next,
  back15,
  forward15,
}: PlayerMobileControlsProps) {
  const showPrevNext = Boolean(previous && next);
  const showSkip = Boolean(back15 && forward15);
  const showOptions = Boolean(optionsTooltip && onOptions);
  const closeSeparatorSpacing =
    showPrevNext || showSkip ? "mx-1.5" : "ms-0.5 me-3";

  return (
    <div dir="ltr" className="flex shrink-0 items-center gap-0.5">
      {close ? (
        <>
          <PlayerIconButton
            onClick={close.onClick}
            tooltip={close.tooltip}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive"
          >
            <AppIcon icon={IconX} className="text-xs" />
          </PlayerIconButton>
          <div className={`h-5 w-px bg-border ${closeSeparatorSpacing}`} />
        </>
      ) : null}

      {showPrevNext ? (
        <PlayerIconButton
          onClick={previous!.onClick}
          disabled={previous!.disabled}
          tooltip={previous!.tooltip}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
            previous!.disabled
              ? "cursor-not-allowed text-muted-foreground/30"
              : "text-foreground hover:bg-secondary hover:text-primary"
          }`}
        >
          <AppIcon icon={IconPlayerSkipBack} className="text-xs" />
        </PlayerIconButton>
      ) : null}

      {showSkip ? (
        <PlayerIconButton
          onClick={back15!.onClick}
          disabled={back15!.disabled}
          tooltip={back15!.tooltip}
          className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-all hover:bg-secondary hover:text-primary"
        >
          <SkipIcon direction="backward" className="h-5 w-5" />
        </PlayerIconButton>
      ) : null}

      <PlayerIconButton
        tooltip={playTooltip}
        onClick={onToggle}
        disabled={isBuffering}
        className={`flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-all active:scale-95 ${
          isBuffering ? "opacity-80" : "hover:scale-105"
        }`}
      >
        {isBuffering ? (
          <AppIcon icon={IconLoader2} className="animate-spin text-sm" />
        ) : (
          <AppIcon
            icon={isPlaying ? IconPlayerPause : IconPlayerPlay}
            className={`text-sm ${!isPlaying ? "ml-0.5" : ""}`}
          />
        )}
      </PlayerIconButton>

      {showSkip ? (
        <PlayerIconButton
          onClick={forward15!.onClick}
          disabled={forward15!.disabled}
          tooltip={forward15!.tooltip}
          className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-all hover:bg-secondary hover:text-primary"
        >
          <SkipIcon direction="forward" className="h-5 w-5" />
        </PlayerIconButton>
      ) : null}

      {showPrevNext ? (
        <PlayerIconButton
          tooltip={next!.tooltip}
          onClick={next!.onClick}
          disabled={next!.disabled}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
            next!.disabled
              ? "cursor-not-allowed text-muted-foreground/30"
              : "text-foreground hover:bg-secondary hover:text-primary"
          }`}
        >
          <AppIcon icon={IconPlayerSkipForward} className="text-xs" />
        </PlayerIconButton>
      ) : null}

      {showOptions ? (
        <>
          <div className="mx-1.5 h-5 w-px bg-border" />

          <PlayerIconButton
            tooltip={optionsTooltip!}
            onClick={onOptions!}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-secondary hover:text-foreground"
          >
            <AppIcon icon={IconDotsVertical} className="text-xs" />
          </PlayerIconButton>
        </>
      ) : null}
    </div>
  );
}
