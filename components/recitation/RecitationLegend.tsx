"use client";

import { useId } from "react";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";

type LegendMark = "wrong" | "missed" | "unclear";

interface RecitationLegendProps {
  open: boolean;
  onToggle?: () => void;
  showToggle?: boolean;
}

const MARK_STYLES: Record<
  LegendMark,
  { line: string; badge: string; icon: string }
> = {
  wrong: {
    line: "border-b-2 border-destructive",
    badge: "bg-destructive text-destructive-foreground",
    icon: "!",
  },
  missed: {
    line: "border-b-2 border-dashed border-destructive/60",
    badge: "bg-destructive/10 text-destructive ring-1 ring-destructive/30",
    icon: "×",
  },
  unclear: {
    line: "border-b-2 border-dotted border-info/70",
    badge: "bg-info/10 text-info ring-1 ring-info/30",
    icon: "?",
  },
};

function MarkerSample({ mark }: { mark: LegendMark }) {
  const style = MARK_STYLES[mark];

  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-10 w-20 items-center justify-center"
    >
      <span className={`absolute inset-x-0 bottom-2 h-0 ${style.line}`} />
      <span
        className={`relative z-10 flex h-4 w-4 -translate-y-2.5 items-center justify-center rounded-full text-[9px] font-bold leading-none ${style.badge}`}
      >
        {style.icon}
      </span>
    </span>
  );
}

export function RecitationLegend({
  open,
  onToggle,
  showToggle = true,
}: RecitationLegendProps) {
  const { t } = useTranslation();
  const tableId = useId();
  const marks: LegendMark[] = ["wrong", "missed", "unclear"];

  return (
    <section className="surface-card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-foreground">
          {t("recitation.legend.title")}
        </h2>
        {showToggle && onToggle ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={tableId}
          >
            <AppIcon
              icon={open ? IconChevronUp : IconChevronDown}
              className="text-sm"
            />
            {open ? t("recitation.legend.hide") : t("recitation.legend.show")}
          </Button>
        ) : null}
      </div>

      {open ? (
        <div
          id={tableId}
          className="mt-4 overflow-hidden rounded-xl border border-border/60"
        >
          <table className="w-full text-start text-sm">
            <tbody>
              {marks.map((mark) => (
                <tr
                  key={mark}
                  className="border-b border-border/40 last:border-b-0"
                >
                  <td className="w-28 px-3 py-2.5 align-middle">
                    <MarkerSample mark={mark} />
                  </td>
                  <td className="px-3 py-2.5 align-middle text-muted-foreground">
                    {t(`recitation.legend.${mark}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
