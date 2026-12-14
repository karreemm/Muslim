"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconGripVertical,
  IconLock,
  IconMinus,
  IconPlus,
  IconRestore,
} from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBottomNav } from "@/context/navigation/BottomNavContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  BOTTOM_NAV_MAX,
  ENABLED_NAV_DESTINATIONS,
  MORE_DESTINATION,
  getDestination,
  isDestinationEnabled,
  type NavDestination,
} from "@/constants/navigation";

type BarEditorProps = {
  open: boolean;
  onClose: () => void;
};

export function BarEditor({ open, onClose }: BarEditorProps) {
  const { t } = useTranslation();
  const { items, add, remove, move, reset } = useBottomNav();
  const [message, setMessage] = useState<string | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const moveRef = useRef(move);

  useEffect(() => {
    moveRef.current = move;
  }, [move]);

  const handleClose = () => {
    setMessage(null);
    setDraggingIndex(null);
    onClose();
  };

  const selected = items
    .map((id) => getDestination(id))
    .filter(
      (destination): destination is NavDestination =>
        destination !== undefined && isDestinationEnabled(destination),
    );

  const available = ENABLED_NAV_DESTINATIONS.filter(
    (destination) => destination.removable && !items.includes(destination.id),
  );

  const handleAdd = (id: (typeof ENABLED_NAV_DESTINATIONS)[number]["id"]) => {
    if (items.length >= BOTTOM_NAV_MAX) {
      setMessage(t("navbar.barFull"));
      return;
    }
    if (!add(id)) {
      setMessage(t("navbar.barFull"));
      return;
    }
    setMessage(null);
  };

  const handleRemove = (id: (typeof ENABLED_NAV_DESTINATIONS)[number]["id"]) => {
    if (!remove(id)) {
      setMessage(t("navbar.barMinimum", { min: 2 }));
      return;
    }
    setMessage(null);
  };

  const startDrag = (event: React.PointerEvent<HTMLElement>, index: number) => {
    event.preventDefault();
    let current = index;
    setDraggingIndex(index);

    const rows = () =>
      Array.from(
        listRef.current?.querySelectorAll<HTMLElement>("[data-nav-row]") ?? [],
      );

    const onMove = (moveEvent: PointerEvent) => {
      const target = rows().findIndex((element) => {
        const rect = element.getBoundingClientRect();
        return moveEvent.clientY >= rect.top && moveEvent.clientY <= rect.bottom;
      });

      if (target >= 0 && target !== current) {
        moveRef.current(current, target);
        current = target;
        setDraggingIndex(target);
      }
    };

    const onEnd = () => {
      setDraggingIndex(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={t("navbar.editBottomBar")}
      closeLabel={t("common.close")}
    >
      <ul ref={listRef} className="divide-y divide-border/60">
        {selected.map((destination, index) => {
          const label = t(destination.shortLabelKey ?? destination.labelKey);
          const locked = !destination.removable;

          return (
            <li
              key={destination.id}
              data-nav-row=""
              onPointerDown={(event) => {
                const target = event.target as HTMLElement;
                const button = target.closest("button");
                if (button && !button.hasAttribute("data-drag-handle")) return;
                startDrag(event, index);
              }}
              className={`flex touch-none items-center gap-2 py-2 ${
                draggingIndex === index ? "rounded-xl bg-primary/5" : ""
              }`}
            >
              <button
                type="button"
                data-drag-handle=""
                aria-label={t("navbar.reorder", { name: label })}
                title={t("navbar.dragHint")}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    move(index, index - 1);
                  }
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    move(index, index + 1);
                  }
                }}
                className="flex h-10 w-8 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
              >
                <AppIcon icon={IconGripVertical} className="text-base" />
              </button>

              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <AppIcon icon={destination.icon} className="text-base" />
              </span>

              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {label}
              </span>

              {locked ? (
                <span
                  title={t("navbar.fixed")}
                  className="flex h-9 w-9 items-center justify-center text-muted-foreground"
                >
                  <AppIcon icon={IconLock} className="text-sm" />
                </span>
              ) : null}

              {!locked ? (
                <button
                  type="button"
                  onClick={() => handleRemove(destination.id)}
                  aria-label={t("navbar.remove", { name: label })}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <AppIcon icon={IconMinus} className="text-sm" />
                </button>
              ) : null}
            </li>
          );
        })}

        <li className="flex items-center gap-2 py-2">
          <span className="h-10 w-8" aria-hidden="true" />
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <AppIcon icon={MORE_DESTINATION.icon} className="text-base" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">
            {t(MORE_DESTINATION.labelKey)}
          </span>
          <span
            title={t("navbar.fixed")}
            className="flex h-9 w-9 items-center justify-center text-muted-foreground"
          >
            <AppIcon icon={IconLock} className="text-sm" />
          </span>
        </li>
      </ul>

      {message ? (
        <p role="status" aria-live="polite" className="mt-3 text-sm text-destructive">
          {message}
        </p>
      ) : null}

      <div className="mt-6 border-t border-border pt-4">
        <h3 className="mb-2 text-sm font-semibold text-foreground">
          {t("navbar.availableItems")}
        </h3>
        <ul className="space-y-1">
          {available.map((destination) => {
            const label = t(destination.shortLabelKey ?? destination.labelKey);
            return (
              <li key={destination.id} className="flex items-center gap-2 py-1">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/60 text-secondary-foreground">
                  <AppIcon icon={destination.icon} className="text-base" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {label}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdd(destination.id)}
                  aria-label={t("navbar.add", { name: label })}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <AppIcon icon={IconPlus} className="text-sm" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => {
          reset();
          setMessage(null);
        }}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AppIcon icon={IconRestore} className="text-base" />
        {t("navbar.restoreDefaultBar")}
      </button>
    </BottomSheet>
  );
}
