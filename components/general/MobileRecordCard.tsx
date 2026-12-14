"use client";

import type { ReactNode } from "react";
import { IconChevronDown } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";

interface MobileRecordCardProps {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  aside?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  expanded?: boolean;
  onToggle?: () => void;
  detailsId?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * Shared mobile presentation for DataTable-backed pages. Keeps cards on phones
 * visually identical while the desktop keeps the standard table.
 */
export function MobileRecordCard({
  title,
  subtitle,
  badge,
  aside,
  meta,
  actions,
  expanded = false,
  onToggle,
  detailsId,
  children,
  className,
}: MobileRecordCardProps) {
  const header = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {badge}
          <p className="truncate text-lg font-semibold text-foreground">
            {title}
          </p>
          {subtitle ? (
            <div className="mt-0.5 text-xs text-muted-foreground">
              {subtitle}
            </div>
          ) : null}
        </div>
        {aside ? (
          <div className="flex shrink-0 flex-col items-end gap-1">{aside}</div>
        ) : null}
      </div>
      {meta || onToggle ? (
        <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
          {meta}
          {onToggle ? (
            <AppIcon
              icon={IconChevronDown}
              className={cn(
                "text-[11px] transition-transform",
                expanded && "rotate-180",
              )}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );

  return (
    <article
      className={cn(
        "surface-card overflow-hidden",
        expanded && "border-primary/20",
        className,
      )}
    >
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={detailsId}
          className="w-full px-4 py-3 text-start"
        >
          {header}
        </button>
      ) : (
        <div className="w-full px-4 py-3">{header}</div>
      )}

      {actions ? (
        <div className="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2">
          {actions}
        </div>
      ) : null}

      {expanded && children ? <div id={detailsId}>{children}</div> : null}
    </article>
  );
}
