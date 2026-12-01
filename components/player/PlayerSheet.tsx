"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

export interface PlayerSheetAction {
  key: string;
  label: string;
  icon?: TablerIcon;
  text?: string;
  onClick: () => void;
  disabled?: boolean;
}

interface PlayerSheetProps {
  open: boolean;
  title: string;
  subtitle: string;
  badge?: string;
  actions: PlayerSheetAction[];
  onClose: () => void;
  footer?: React.ReactNode;
}

/**
 * Shared mobile action sheet. Rendered in a portal so the backdrop sits above
 * page content, and a pointerdown anywhere outside the panel closes it.
 */
export default function PlayerSheet({
  open,
  title,
  subtitle,
  badge,
  actions,
  onClose,
  footer,
}: PlayerSheetProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const panel = panelRef.current;
      if (panel && event.target instanceof Node && panel.contains(event.target)) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[499] bg-black/30 backdrop-blur-sm md:hidden"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        className="fixed bottom-[80px] left-4 right-4 z-[500] overflow-hidden rounded-3xl border border-border bg-popover/95 shadow-2xl backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-4 duration-300 md:hidden"
      >
        <div className="border-b border-border px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-foreground">{title}</h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>
            {badge ? (
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                {badge}
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-4">
          {actions.map((action) => (
            <button
              key={action.key}
              type="button"
              disabled={action.disabled}
              onClick={() => {
                action.onClick();
                onClose();
              }}
              className="flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {action.icon ? (
                <AppIcon icon={action.icon} className="text-base text-muted-foreground" />
              ) : (
                <span className="min-w-6 text-center text-xs font-bold tabular-nums text-muted-foreground">
                  {action.text}
                </span>
              )}
              <span className="truncate">{action.label}</span>
            </button>
          ))}
        </div>

        {footer ? <div className="border-t border-border px-4 py-3">{footer}</div> : null}
      </div>
    </>,
    document.body,
  );
}
