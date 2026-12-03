"use client";

import type { Icon as TablerIcon } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTranslation } from "@/hooks/general/useTranslation";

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
  actions: PlayerSheetAction[];
  onClose: () => void;
  footer?: React.ReactNode;
}

/** Mobile player actions, presented with the same bottom-sheet chrome as the rest. */
export default function PlayerSheet({
  open,
  title,
  subtitle,
  actions,
  onClose,
  footer,
}: PlayerSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      description={subtitle}
      closeLabel={t("common.close")}
    >
      <div className="grid grid-cols-2 gap-2">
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

      {footer ? <div className="mt-4 border-t border-border pt-3">{footer}</div> : null}
    </BottomSheet>
  );
}
