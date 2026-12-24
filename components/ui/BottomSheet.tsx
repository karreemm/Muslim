"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";

import { cn } from "@/components/ui/cn";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  closeLabel: string;
  panelClassName?: string;
  /** When false, the panel keeps a fixed frame and children own scrolling. */
  panelScroll?: boolean;
  /** Optional back action for nested sheet views. */
  onBack?: () => void;
  backLabel?: string;
};

/**
 * A bottom sheet on phones that becomes a centered modal on desktop.
 * Headless UI provides the focus trap, Escape handling, scroll lock, and
 * outside-click dismissal.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  closeLabel,
  panelClassName,
  panelScroll = true,
  onBack,
  backLabel,
}: BottomSheetProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  // Headless UI closes on pointerdown, which can let the following click fall
  // through to the page behind the sheet. Dismiss on the backdrop pointerdown
  // instead, then swallow the matching click so it cannot reach the page.
  const swallowClickRef = useRef(false);
  const dragStartYRef = useRef(0);
  const dragStartExpandedRef = useRef(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (open) {
      setDragOffset(0);
      setIsDragging(false);
      setIsExpanded(false);
    }
  }, [open]);

  const startSheetDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartYRef.current = event.clientY;
    dragStartExpandedRef.current = isExpanded;
    setIsDragging(true);
  };

  const moveSheetDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;

    const delta = event.clientY - dragStartYRef.current;
    setDragOffset(delta);
  };

  const endSheetDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;

    const delta = event.clientY - dragStartYRef.current;
    setIsDragging(false);
    setDragOffset(0);

    if (delta > 100) {
      onClose();
      return;
    }

    if (delta < -60) {
      setIsExpanded(true);
      return;
    }

    if (dragStartExpandedRef.current && delta > 60) {
      setIsExpanded(false);
    }

    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [open, onClose]);

  const dismissFromBackdrop = (event: React.SyntheticEvent) => {
    if (event.target !== event.currentTarget) return;

    event.preventDefault();
    event.stopPropagation();

    if (!swallowClickRef.current) {
      swallowClickRef.current = true;

      const swallowClick = (clickEvent: MouseEvent) => {
        swallowClickRef.current = false;
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
      };

      // The listener must outlive this sheet: the click arrives after the
      // backdrop has already been removed from the DOM.
      window.addEventListener("click", swallowClick, { capture: true, once: true });
      window.setTimeout(() => {
        swallowClickRef.current = false;
        window.removeEventListener("click", swallowClick, true);
      }, 400);
    }

    onClose();
  };

  return (
    <Dialog open={open} onClose={() => {}} className="fixed inset-0 z-[600]">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />

      <div
        className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4"
        onPointerDown={dismissFromBackdrop}
        onClick={dismissFromBackdrop}
      >
        <DialogPanel
          style={{
            maxHeight: isExpanded ? "100dvh" : undefined,
            height: isExpanded ? "100dvh" : undefined,
            paddingTop: isExpanded
              ? "calc(1.5rem + env(safe-area-inset-top, 0px))"
              : undefined,
            transform: dragOffset ? `translateY(${dragOffset}px)` : undefined,
            transition: isDragging ? "none" : "transform 200ms ease-out",
          }}
          className={cn(
            "relative w-full border border-border bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-foreground shadow-2xl sm:max-h-[92dvh] sm:max-w-lg sm:rounded-2xl sm:pb-6",
            panelScroll
              ? "overflow-y-auto overscroll-contain"
              : "flex flex-col overflow-hidden",
            isExpanded ? "rounded-none" : "max-h-[92dvh] rounded-t-3xl",
            panelClassName,
          )}
        >
          <div
            role="presentation"
            onPointerDown={startSheetDrag}
            onPointerMove={moveSheetDrag}
            onPointerUp={endSheetDrag}
            onPointerCancel={endSheetDrag}
            className="mx-auto -mt-2 mb-2 flex h-7 w-full shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing sm:hidden"
          >
            <span className="h-1.5 w-10 rounded-full bg-border" />
          </div>

          <div className="flex min-w-0 shrink-0 items-start gap-2">
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold text-foreground">
                {title}
              </DialogTitle>
              {description ? (
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              ) : null}
            </div>

            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={backLabel ?? t("common.back")}
                className="ms-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {language === "ar" ? (
                  <IconArrowLeft className="h-4 w-4" />
                ) : (
                  <IconArrowRight className="h-4 w-4" />
                )}
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="sr-only"
            >
              {closeLabel}
            </button>
          </div>

          <div
            className={
              panelScroll
                ? "mt-5"
                : "mt-5 flex min-h-0 flex-1 flex-col overflow-hidden"
            }
          >
            {children}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
