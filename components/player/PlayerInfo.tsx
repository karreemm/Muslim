"use client";

import Link from "next/link";

interface PlayerInfoProps {
  title: string;
  subtitle: React.ReactNode;
  mobile?: boolean;
  href?: string;
  onClick?: () => void;
  subtitleHref?: string;
  subtitleOnClick?: () => void;
}

/**
 * Shared player title/subtitle. Titles use the primary colour; each line can
 * have its own destination while keeping the same truncation.
 */
export default function PlayerInfo({
  title,
  subtitle,
  mobile = false,
  href,
  onClick,
  subtitleHref,
  subtitleOnClick,
}: PlayerInfoProps) {
  const titleInteractiveClass = "transition-opacity hover:opacity-80";
  const subtitleInteractiveClass = "transition-colors hover:text-primary";

  const titleContent = href ? (
    <Link href={href} className={`block truncate ${titleInteractiveClass}`}>
      {title}
    </Link>
  ) : onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full truncate text-start ${titleInteractiveClass}`}
    >
      {title}
    </button>
  ) : (
    title
  );

  const subtitleContent = subtitleHref ? (
    <Link href={subtitleHref} className={`block truncate ${subtitleInteractiveClass}`}>
      {subtitle}
    </Link>
  ) : subtitleOnClick ? (
    <button
      type="button"
      onClick={subtitleOnClick}
      className={`block w-full truncate text-start ${subtitleInteractiveClass}`}
    >
      {subtitle}
    </button>
  ) : (
    subtitle
  );

  return (
    <div className="flex min-w-0 flex-col items-start justify-center">
      <h3
        className={`max-w-full truncate font-bold leading-tight text-primary ${
          mobile ? "text-sm" : "text-base"
        }`}
      >
        {titleContent}
      </h3>
      <div
        className={`mt-0.5 flex max-w-full items-center gap-2 text-muted-foreground ${
          mobile ? "text-[11px]" : "text-xs"
        }`}
      >
        <span className="min-w-0 max-w-full truncate font-medium">{subtitleContent}</span>
      </div>
    </div>
  );
}
