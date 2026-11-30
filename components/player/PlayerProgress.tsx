"use client";

import { useRef } from "react";
import AudioPlayerProgressBar from "@/components/general/audio-player/AudioPlayerProgressBar";

function formatClock(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const total = Math.floor(value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

interface PlayerProgressProps {
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  progressRef?: React.RefObject<HTMLInputElement | null>;
  formatTime?: (value: number) => string;
  progressPercentage?: number;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
  onTouchStart?: () => void;
  onTouchEnd?: () => void;
  onJumpToAyah?: () => void;
  /** Hide the current/duration labels (used by the radio's decorative bar). */
  showTimes?: boolean;
  /** Render a non-interactive bar (used by the radio's decorative bar). */
  disabled?: boolean;
}

/**
 * Shared progress row. Colour, height, thumb and spacing come from the read
 * player's slider; read, listen and radio all render through this component.
 */
export default function PlayerProgress({
  currentTime,
  duration,
  onSeek,
  progressRef,
  formatTime = formatClock,
  progressPercentage,
  onPointerDown = () => {},
  onPointerUp = () => {},
  onTouchStart = () => {},
  onTouchEnd = () => {},
  onJumpToAyah = () => {},
  showTimes = true,
  disabled = false,
}: PlayerProgressProps) {
  const fallbackRef = useRef<HTMLInputElement | null>(null);
  const percentage =
    progressPercentage ?? (duration > 0 ? (currentTime / duration) * 100 : 0);

  return (
    <AudioPlayerProgressBar
      progressRef={progressRef ?? fallbackRef}
      currentTime={currentTime}
      duration={duration}
      formatTime={formatTime}
      progressPercentage={percentage}
      onChange={(value) => onSeek(value)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onJumpToAyah={onJumpToAyah}
      showTimes={showTimes}
      disabled={disabled}
    />
  );
}
