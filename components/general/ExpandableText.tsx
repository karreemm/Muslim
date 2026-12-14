"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { cn } from "@/components/ui/cn";

interface ExpandableTextProps {
  text: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  className?: string;
  showAllLabel: string;
  showLessLabel: string;
}

/**
 * One-line Arabic text with a “show all” control right after the truncation.
 * Expanding keeps the exact same font, size, and colour.
 */
export function ExpandableText({
  text,
  expanded,
  onToggle,
  className,
  showAllLabel,
  showLessLabel,
}: ExpandableTextProps) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [clamped, setClamped] = useState(false);

  useLayoutEffect(() => {
    if (expanded) return;

    const element = textRef.current;
    if (!element) return;

    const measure = () => {
      setClamped(element.scrollHeight > element.clientHeight + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (document.fonts) {
      void document.fonts.ready.then(measure).catch(() => {});
    }

    return () => observer.disconnect();
  }, [expanded, text]);

  const showToggle = expanded || clamped;

  return (
    <div className="relative" dir="rtl">
      <p
        ref={textRef}
        className={cn(!expanded && "line-clamp-1", className)}
      >
        {text}
      </p>

      {showToggle ? (
        <button
          type="button"
          onClick={onToggle}
          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary"
        >
          {expanded ? showLessLabel : showAllLabel}
          <AppIcon
            icon={expanded ? IconChevronUp : IconChevronDown}
            className="text-[11px]"
          />
        </button>
      ) : null}
    </div>
  );
}
