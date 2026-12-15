"use client";

import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";

interface AzkarCategoryStarButtonProps {
  isStarred: boolean;
  onToggle: () => void;
  label: string;
  className?: string;
}

export default function AzkarCategoryStarButton({
  isStarred,
  onToggle,
  label,
  className,
}: AzkarCategoryStarButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isStarred}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      className={cn(
        "z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isStarred
          ? "bg-yellow-500/15 text-yellow-500"
          : "text-muted-foreground/40 hover:bg-yellow-500/10 hover:text-yellow-500",
        className,
      )}
    >
      <AppIcon icon={isStarred ? IconStarFilled : IconStar} className="text-base" />
    </button>
  );
}
