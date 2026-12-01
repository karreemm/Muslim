"use client";

import Link from "next/link";

interface PlayerInfoProps {
  title: string;
  subtitle: React.ReactNode;
  badge?: string;
  mobile?: boolean;
  href?: string;
  onClick?: () => void;
}

/**
 * Shared player title/subtitle. When a destination is provided, both the surah
 * and reciter labels become clickable while keeping the same truncation.
 */
export default function PlayerInfo({
  title,
  subtitle,
  badge,
  mobile = false,
  href,
  onClick,
}: PlayerInfoProps) {
  const interactiveClass = "transition-colors hover:text-primary";

  const titleContent = href ? (
    <Link href={href} className={`block truncate ${interactiveClass}`}>
      {title}
    </Link>
  ) : onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full truncate text-start ${interactiveClass}`}
    >
      {title}
    </button>
  ) : (
    title
  );

  const subtitleContent = href ? (
    <Link href={href} className={`block truncate ${interactiveClass}`}>
      {subtitle}
    </Link>
  ) : onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full truncate text-start ${interactiveClass}`}
    >
      {subtitle}
    </button>
  ) : (
    subtitle
  );

  return (
    <div className="min-w-0 flex flex-col justify-center">
      <h3
        className={`truncate font-bold leading-tight text-foreground ${
          mobile ? "text-sm" : "text-base"
        }`}
      >
        {titleContent}
      </h3>
      <div
        className={`mt-0.5 flex items-center gap-2 text-muted-foreground ${
          mobile ? "text-[11px]" : "text-xs"
        }`}
      >
        <span className="min-w-0 flex-1 truncate font-medium">{subtitleContent}</span>
        {badge ? (
          <>
            <span className="text-border">|</span>
            <span className="rounded-full bg-muted px-2 py-0.5 tabular-nums">
              {badge}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}
