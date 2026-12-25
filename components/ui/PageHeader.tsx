import { cn } from "./cn";

export type PageHeaderProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
  quote?: React.ReactNode;
  /**
   * Use `2` when the page has another primary `<h1>` in the DOM (for example
   * an alternate view switched purely with CSS); it keeps the visual style
   * and exposes the same level-1 accessibility role without a second `<h1>`.
   */
  headingLevel?: 1 | 2;
};

export function PageHeader({
  title,
  subtitle,
  icon,
  align = "center",
  className,
  quote,
  headingLevel = 1,
}: PageHeaderProps) {
  const Heading = headingLevel === 2 ? "h2" : "h1";

  return (
    <header
      className={cn(
        "mb-10",
        align === "center" ? "text-center" : "text-start",
        className,
      )}
    >
      {quote}
      {icon ? (
        <div
          className={cn(
            "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary",
            align === "center" && "mx-auto",
          )}
        >
          {icon}
        </div>
      ) : null}
      <Heading className="type-page" {...(headingLevel === 2 ? { "aria-level": 1 } : {})}>
        {title}
      </Heading>
      {subtitle ? (
        <p className="mt-3 text-sm text-muted-foreground md:text-base">{subtitle}</p>
      ) : null}
    </header>
  );
}
