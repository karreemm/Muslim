import { cn } from "./cn";

interface ContentDividerProps {
  className?: string;
}

/** Centered hairline separating Arabic content from its English pair. */
export function ContentDivider({ className }: ContentDividerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("mx-auto block h-px w-16 bg-border/70", className)}
    />
  );
}
