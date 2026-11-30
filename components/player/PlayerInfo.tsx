"use client";

interface PlayerInfoProps {
  title: string;
  subtitle: React.ReactNode;
  badge?: string;
  mobile?: boolean;
}

export default function PlayerInfo({
  title,
  subtitle,
  badge,
  mobile = false,
}: PlayerInfoProps) {
  return (
    <div className="min-w-0 flex flex-col justify-center">
      <h3
        className={`truncate font-bold leading-tight text-foreground ${
          mobile ? "text-sm" : "text-base"
        }`}
      >
        {title}
      </h3>
      <div
        className={`mt-0.5 flex items-center gap-2 text-muted-foreground ${
          mobile ? "text-[11px]" : "text-xs"
        }`}
      >
        <span className="truncate font-medium">{subtitle}</span>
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
