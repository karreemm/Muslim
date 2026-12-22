"use client";

import { useEffect, useState } from "react";
import type { LoadProgress, LoadStage } from "@tilawa/core";

import SearchableDropdown from "@/components/general/SearchableDropdown";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/context/general/LanguageContext";
import { useAyahDropdowns } from "@/hooks/general/useAyahDropdowns";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { RecitationWorkerStatus } from "@/hooks/recitation/useRecitationWorker";

interface RecitationSetupProps {
  surahNumber: number;
  mode: "full" | "range";
  fromAyah: number;
  toAyah: number;
  summary: string;
  workerStatus: RecitationWorkerStatus;
  progress: LoadProgress | null;
  downloaded: boolean;
  preparingPassage: boolean;
  offlineProgress?: { completed: number; total: number } | null;
  error: string | null;
  onSurahChange: (surah: number, ayah?: number) => void;
  onModeChange: (mode: "full" | "range") => void;
  onFromChange: (ayah: number) => void;
  onToChange: (ayah: number) => void;
  onDownload: () => void;
  onLaunch: () => void;
}

const STAGE_PROGRESS: Record<LoadStage, readonly [number, number]> = {
  model: [0.02, 0.7],
  reference: [0.7, 0.88],
  warmup: [0.88, 0.96],
};

function progressLabel(
  progress: LoadProgress | null,
  preparingPassage: boolean,
  t: (key: string) => string,
) {
  if (preparingPassage) return t("recitation.setup.starting");
  if (!progress) return t("recitation.setup.loading");
  if (progress.stage === "warmup") return t("recitation.setup.loading");
  if (progress.stage === "reference") return t("recitation.setup.preparing");
  return progress.fromCache
    ? t("recitation.setup.loading")
    : t("recitation.setup.downloading");
}

function overallProgress(
  progress: LoadProgress | null,
  preparingPassage: boolean,
  workerStatus: RecitationWorkerStatus,
) {
  if (progress) {
    const [start, end] = STAGE_PROGRESS[progress.stage] ?? [0, 1];
    const fraction = Math.min(1, Math.max(0, progress.fraction));
    return start + fraction * (end - start);
  }

  // The model is already cached; the remaining work is passage + microphone.
  if (preparingPassage && workerStatus === "ready") return 0.96;
  return 0.04;
}

export function RecitationSetup({
  surahNumber,
  mode,
  fromAyah,
  toAyah,
  summary,
  workerStatus,
  progress,
  downloaded,
  preparingPassage,
  offlineProgress = null,
  error,
  onSurahChange,
  onModeChange,
  onFromChange,
  onToChange,
  onDownload,
  onLaunch,
}: RecitationSetupProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const fromDropdown = useAyahDropdowns(language, surahNumber, fromAyah);
  const toDropdown = useAyahDropdowns(language, surahNumber, toAyah);

  const [overall, setOverall] = useState(0);

  const busy =
    workerStatus === "loading" ||
    workerStatus === "ending" ||
    preparingPassage ||
    Boolean(offlineProgress);

  useEffect(() => {
    if (!busy) {
      setOverall(0);
      return;
    }
    if (offlineProgress) return;

    const target = overallProgress(progress, preparingPassage, workerStatus);
    setOverall((current) => Math.max(current, target));
  }, [busy, offlineProgress, preparingPassage, progress, workerStatus]);

  const offlinePercent =
    offlineProgress && offlineProgress.total > 0
      ? Math.round((offlineProgress.completed / offlineProgress.total) * 100)
      : 0;
  const progressPercent = offlineProgress
    ? Math.max(4, offlinePercent)
    : Math.max(4, Math.round(overall * 100));
  const progressText = offlineProgress
    ? t("recitation.setup.preparingOffline")
    : progressLabel(progress, preparingPassage, t);

  return (
    <div className="flex flex-col gap-5">
      <section className="surface-card card-pad order-1 space-y-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            {t("recitation.privacy")}
          </p>
          <p className="text-xs text-muted-foreground">{t("recitation.setup.oneTime")}</p>
        </div>
        <p className="rounded-xl border border-border/60 bg-secondary/20 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">
            {t("recitation.scopeSubject")}
          </strong>{" "}
          {t("recitation.scope")}
        </p>

        {busy ? (
          <div className="space-y-2" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
              <span>{progressText}</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                data-testid="recitation-start-progress"
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" disabled={busy} onClick={downloaded ? onLaunch : onDownload}>
            {downloaded ? t("recitation.setup.launch") : t("recitation.setup.download")}
          </Button>
          {workerStatus === "error" ? (
            <Button variant="outline" size="lg" onClick={onDownload}>
              {t("recitation.setup.retry")}
            </Button>
          ) : null}
        </div>
      </section>

      <section className="surface-card card-pad order-2 space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 text-sm font-medium text-foreground">
            <SearchableDropdown
              language={language}
              label={t("recitation.setup.chooseSurah")}
              searchPlaceholder={t("generateAyahImage.surahSearchPlaceholder")}
              selectedLabel={fromDropdown.selectedSurahLabel}
              searchValue={fromDropdown.surahQuery}
              onSearchChange={fromDropdown.setSurahQuery}
              isOpen={fromDropdown.showSurahDropdown}
              setIsOpen={fromDropdown.setShowSurahDropdown}
              items={fromDropdown.surahDropdownItems}
              onSelect={(value, item) => onSurahChange(value, item.ayahNumber)}
              emptyLabel={fromDropdown.surahEmptyLabel}
            />
          </div>

          <div className="space-y-1.5 text-sm font-medium text-foreground">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={mode === "full"}
                onClick={() => onModeChange("full")}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "full"
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground/80 hover:border-primary/30 hover:text-primary"
                }`}
              >
                {t("recitation.setup.full")}
              </button>
              <button
                type="button"
                aria-pressed={mode === "range"}
                onClick={() => onModeChange("range")}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                  mode === "range"
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground/80 hover:border-primary/30 hover:text-primary"
                }`}
              >
                {t("recitation.setup.range")}
              </button>
            </div>
          </div>
        </div>

        {mode === "range" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 text-sm font-medium text-foreground">
              <span>{t("recitation.setup.from")}</span>
              <SearchableDropdown
                language={language}
                label={t("recitation.setup.from")}
                searchPlaceholder={t("generateAyahImage.ayahSearchPlaceholder")}
                selectedLabel={fromDropdown.selectedAyahLabel}
                searchValue={fromDropdown.ayahQuery}
                onSearchChange={fromDropdown.setAyahQuery}
                isOpen={fromDropdown.showAyahDropdown}
                setIsOpen={fromDropdown.setShowAyahDropdown}
                items={fromDropdown.ayahDropdownItems}
                onSelect={onFromChange}
                emptyLabel={fromDropdown.ayahEmptyLabel}
              />
            </div>

            <div className="space-y-1.5 text-sm font-medium text-foreground">
              <span>{t("recitation.setup.to")}</span>
              <SearchableDropdown
                language={language}
                label={t("recitation.setup.to")}
                searchPlaceholder={t("generateAyahImage.ayahSearchPlaceholder")}
                selectedLabel={toDropdown.selectedAyahLabel}
                searchValue={toDropdown.ayahQuery}
                onSearchChange={toDropdown.setAyahQuery}
                isOpen={toDropdown.showAyahDropdown}
                setIsOpen={toDropdown.setShowAyahDropdown}
                items={toDropdown.ayahDropdownItems}
                onSelect={onToChange}
                emptyLabel={toDropdown.ayahEmptyLabel}
              />
            </div>
          </div>
        ) : null}

        <div className="rounded-xl border border-border/60 bg-secondary/20 px-4 py-3 text-sm font-medium text-foreground">
          {summary}
        </div>
      </section>
    </div>
  );
}
