"use client";

import styles from "@/app/styles/modules/AudioPlayer.module.css";

interface AudioPlayerProgressBarProps {
  progressRef: React.RefObject<HTMLInputElement | null>;
  currentTime: number;
  duration: number;
  formatTime: (value: number) => string;
  progressPercentage: number;
  onChange: (value: number) => void;
  onPointerDown: () => void;
  onPointerUp: () => void;
  onTouchStart: () => void;
  onTouchEnd: () => void;
  onJumpToAyah: () => void;
  showTimes?: boolean;
  disabled?: boolean;
}

export default function AudioPlayerProgressBar({
  progressRef,
  currentTime,
  duration,
  formatTime,
  progressPercentage,
  onChange,
  onPointerDown,
  onPointerUp,
  onTouchStart,
  onTouchEnd,
  onJumpToAyah,
  showTimes = true,
  disabled = false,
}: AudioPlayerProgressBarProps) {
  return (
    <div className="px-4 pt-2 pb-1 max-w-7xl mx-auto w-full">
      <div dir="ltr" className="flex items-center gap-3">
        {showTimes ? (
          <span className="text-[10px] font-mono text-muted-foreground min-w-[40px] tabular-nums hidden sm:block">
            {formatTime(currentTime)}
          </span>
        ) : null}
        <div className="flex-1 relative group h-5 flex items-center">
          <input
            ref={progressRef}
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={currentTime}
            disabled={disabled}
            onChange={(e) => {
              onChange(parseFloat(e.target.value));
            }}
            onMouseDown={() => {
              onPointerDown();
            }}
            onMouseUp={() => {
              onPointerUp();
              onJumpToAyah();
            }}
            onTouchStart={() => {
              onTouchStart();
            }}
            onTouchEnd={() => {
              onTouchEnd();
              onJumpToAyah();
            }}
            className={`w-full h-1.5 sm:h-2 rounded-full appearance-none bg-muted accent-primary ${styles.audioSlider} transition-all ${disabled ? "cursor-default" : "cursor-pointer"}`}
            style={{
              background: `linear-gradient(to right, hsl(var(--primary)) 0%, hsl(var(--primary)) ${progressPercentage}%, hsl(var(--muted)) ${progressPercentage}%, hsl(var(--muted)) 100%)`,
            }}
          />
        </div>
        {showTimes ? (
          <>
            <span className="text-[10px] font-mono text-muted-foreground min-w-[40px] text-right tabular-nums hidden sm:block">
              {formatTime(duration)}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground min-w-[40px] text-right tabular-nums sm:hidden">
              {formatTime(currentTime)}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}
