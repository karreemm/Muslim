"use client";

import { IconCircleCheckFilled } from "@tabler/icons-react";

import { AppIcon } from "@/components/icons/AppIcon";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";

interface WirdCompletionToastProps {
  open: boolean;
  onBackHome: () => void;
  onContinueReading: () => void;
}

export default function WirdCompletionToast({
  open,
  onBackHome,
  onContinueReading,
}: WirdCompletionToastProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-height)+1rem)] z-[220] px-4 lg:bottom-6">
      <div
        role="status"
        aria-live="polite"
        className="surface-card mx-auto flex max-w-2xl flex-col gap-3 p-4 text-start shadow-2xl shadow-primary/15 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <AppIcon icon={IconCircleCheckFilled} className="text-xl" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">
              {t("khatmat.wirdDoneTitle")}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("khatmat.wirdDoneBody")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={onBackHome}
            className="sm:whitespace-nowrap"
          >
            {t("khatmat.wirdBackHome")}
          </Button>
          <Button
            size="sm"
            onClick={onContinueReading}
            className="sm:whitespace-nowrap"
          >
            {t("khatmat.wirdContinueReading")}
          </Button>
        </div>
      </div>
    </div>
  );
}
