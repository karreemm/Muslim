"use client";

import { IconTrash } from "@tabler/icons-react";

import { Button } from "@/components/ui/Button";

/**
 * The destructive “clear all” button used below list/table pages. Kept in one
 * place so table and card layouts share the same hover, border, and placement.
 */
export function ClearAllButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <div className="flex justify-end">
      <Button
        variant="ghost"
        onClick={onClick}
        className="group border border-destructive/20 bg-destructive/10 px-6 py-3 text-destructive hover:bg-destructive hover:text-destructive-foreground"
      >
        <IconTrash className="h-4 w-4 transition-transform group-hover:rotate-12" />
        {label}
      </Button>
    </div>
  );
}
