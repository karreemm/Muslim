"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconChevronDown,
  IconPlayerPlay,
  IconTrash,
} from "@tabler/icons-react";

import DataTable from "@/components/general/DataTable";
import LocalizedLink from "@/components/i18n/LocalizedLink";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import { AppIcon } from "@/components/icons/AppIcon";
import { MicCheckIcon } from "@/components/icons/MicCheckIcon";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { PronunciationNoteLabel } from "@/components/recitation/PronunciationNoteLabel";
import { WordAudioButton } from "@/components/recitation/WordAudioButton";
import FilterDropdown, {
  type FilterOption,
} from "@/components/listen/FilterDropdown";
import { useWordAudio } from "@/hooks/recitation/useWordAudio";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { LoadingMark } from "@/components/ui/LoadingMark";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { cn } from "@/components/ui/cn";
import { surahNames } from "@/constants/quranData";
import { useLanguage } from "@/context/general/LanguageContext";
import { useMainNavbarOffset } from "@/hooks/general/useMainNavbarOffset";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { showAppLoader } from "@/lib/loading";
import { ayahCountUnit } from "@/lib/recitation/format";
import {
  clearRecitationHistory,
  deleteRecitationHistoryEntry,
  filterRecitationHistory,
  historyEntryLength,
  readRecitationHistory,
  recitationHistoryStats,
  sortRecitationHistory,
  type HistoryMistakeType,
  type HistorySort,
  type HistoryStatusFilter,
  type RecitationHistoryEntry,
} from "@/lib/recitation/history";

const SORT_OPTIONS: readonly HistorySort[] = ["date", "accuracy", "length"];

const SORT_LABEL_KEYS: Record<HistorySort, string> = {
  date: "recitation.history.sortDate",
  accuracy: "recitation.history.sortAccuracy",
  length: "recitation.history.sortLength",
};

const STATUS_OPTIONS: readonly HistoryStatusFilter[] = [
  "all",
  "complete",
  "incomplete",
];

const STATUS_LABEL_KEYS: Record<HistoryStatusFilter, string> = {
  all: "recitation.history.statusAll",
  complete: "recitation.history.statusComplete",
  incomplete: "recitation.history.statusIncomplete",
};

function mistakeTypeClass(type: HistoryMistakeType) {
  return type === "unclear" ? "text-info" : "text-destructive";
}

function reciteHref(entry: RecitationHistoryEntry) {
  const params = new URLSearchParams({
    surah: String(entry.surah),
    mode: entry.mode,
  });
  if (entry.mode === "range") {
    params.set("from", String(entry.fromAyah));
    params.set("to", String(entry.toAyah));
  }
  return `/recitation?${params.toString()}`;
}

export default function RecitationHistoryClient() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const mainNavbarOffset = useMainNavbarOffset();

  const [entries, setEntries] = useState<RecitationHistoryEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [sort, setSort] = useState<HistorySort>("date");
  const [sortOpen, setSortOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<HistoryStatusFilter>("all");
  const [statusOpen, setStatusOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<RecitationHistoryEntry | null>(null);

  useEffect(() => {
    setEntries(readRecitationHistory());
    setHydrated(true);
  }, []);

  const localeTag = language === "ar" ? "ar-EG" : "en-US";
  const numberFormat = useMemo(
    () =>
      new Intl.NumberFormat(localeTag, {
        maximumFractionDigits: 1,
      }),
    [localeTag],
  );
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(localeTag, { dateStyle: "medium" }),
    [localeTag],
  );
  const timeFormat = useMemo(
    () => new Intl.DateTimeFormat(localeTag, { timeStyle: "short" }),
    [localeTag],
  );

  const wordAudio = useWordAudio();

  const stats = useMemo(() => recitationHistoryStats(entries), [entries]);
  const filtered = useMemo(
    () => filterRecitationHistory(entries, statusFilter),
    [entries, statusFilter],
  );
  const sorted = useMemo(
    () => sortRecitationHistory(filtered, sort),
    [filtered, sort],
  );

  const toggleExpanded = (id: string) => {
    wordAudio.stop();
    setExpandedId((current) => (current === id ? null : id));
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    wordAudio.stop();
    const id = deleteTarget.id;
    setEntries(deleteRecitationHistoryEntry(id));
    setExpandedId((current) => (current === id ? null : current));
    setDeleteTarget(null);
  };

  const handleDeleteAll = () => {
    wordAudio.stop();
    clearRecitationHistory();
    setEntries([]);
    setExpandedId(null);
  };

  const handleRecite = (entry: RecitationHistoryEntry) => {
    showAppLoader();
    router.push(localizePath(language, reciteHref(entry)));
  };

  const surahName = (entry: RecitationHistoryEntry) => {
    const meta = surahNames[entry.surah - 1];
    if (!meta) return String(entry.surah);
    return language === "ar" ? meta.arTashkeel : meta.en;
  };

  const passageLabel = (entry: RecitationHistoryEntry) =>
    entry.mode === "full"
      ? t("recitation.history.fullSurah")
      : t("recitation.history.rangePassage", {
          from: entry.fromAyah,
          to: entry.toAyah,
        });

  const scoreLabel = (entry: RecitationHistoryEntry) =>
    entry.score === null
      ? "—"
      : t("recitation.history.percent", { value: entry.score });

  const dateLabel = (entry: RecitationHistoryEntry) =>
    dateFormat.format(new Date(entry.at));

  const timeLabel = (entry: RecitationHistoryEntry) =>
    timeFormat.format(new Date(entry.at));

  const statusLabel = (entry: RecitationHistoryEntry) =>
    t(
      entry.incomplete
        ? "recitation.history.incomplete"
        : "recitation.history.complete",
    );

  const renderStatus = (entry: RecitationHistoryEntry) => (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        entry.incomplete
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-success/40 bg-success/10 text-success",
      )}
    >
      {statusLabel(entry)}
    </span>
  );

  const renderDetails = (entry: RecitationHistoryEntry) => {
    const breakdown = (
      [
        ["correct", entry.breakdown.correct],
        ["unclear", entry.breakdown.unclear],
        ["wrong", entry.breakdown.wrong],
        ["missed", entry.breakdown.missed],
        ["extra", entry.breakdown.extra],
        ["notAttempted", entry.breakdown.notAttempted],
        ["hints", entry.breakdown.hints],
      ] as const
    ).filter(([, value]) => value > 0);

    const mistakes = [...entry.mistakes].sort(
      (a, b) => a.ayah - b.ayah || a.index - b.index,
    );

    const notesByKey = new Map<
      string,
      NonNullable<RecitationHistoryEntry["pronunciationNotes"]>
    >();
    for (const note of entry.pronunciationNotes ?? []) {
      const existing = notesByKey.get(note.key);
      if (existing) existing.push(note);
      else notesByKey.set(note.key, [note]);
    }

    return (
      <div className="space-y-4 border-t border-border/60 bg-secondary/20 px-4 py-4">
        <div>
          {breakdown.length > 0 ? (
            <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              {breakdown.map(([key, value], index) => (
                <span key={key} className="inline-flex items-center gap-1">
                  {index > 0 ? (
                    <span aria-hidden="true" className="mx-1">
                      ·
                    </span>
                  ) : null}
                  <span>{t(`recitation.result.${key}`)}</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {numberFormat.format(value)}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mb-3 text-xs text-muted-foreground">
              {t("recitation.history.noWords")}
            </p>
          )}

          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("recitation.history.expandedMistakes")}
          </p>
          {mistakes.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("recitation.history.noMistakes")}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {mistakes.map((mistake) => {
                const notes = notesByKey.get(mistake.key) ?? [];
                return (
                  <li
                    key={`${entry.id}-${mistake.key}`}
                    className="rounded-lg border border-border/40 bg-background/70 px-3 py-2"
                  >
                    <div
                      className={cn(
                        "flex items-center justify-between gap-3",
                        language === "en" && "flex-row-reverse",
                      )}
                    >
                      <span
                        dir="rtl"
                        className="quran-text min-w-0 flex-1 truncate text-lg text-foreground sm:text-xl"
                      >
                        {mistake.expectedText ?? "—"}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-xs">
                        <span
                          className={cn(
                            "font-semibold",
                            mistakeTypeClass(mistake.type),
                          )}
                        >
                          {t(`recitation.result.${mistake.type}`)}
                        </span>
                        <span
                          className="text-muted-foreground"
                          aria-hidden="true"
                        >
                          /
                        </span>
                        <span className="text-muted-foreground">
                          {t("recitation.history.mistakeAyahLabel")}:
                        </span>
                        <span className="font-mono text-sm font-semibold text-muted-foreground">
                          {numberFormat.format(mistake.ayah)}
                        </span>
                        <span
                          aria-hidden="true"
                          className="mx-0.5 h-4 w-px bg-border"
                        />
                        <WordAudioButton
                          wordKey={mistake.key}
                          audio={wordAudio}
                          onPlay={wordAudio.play}
                          onStop={wordAudio.stop}
                          compact
                        />
                      </span>
                    </div>
                    {notes.length > 0 ? (
                      <div className="mt-2 border-t border-border/60 pt-2">
                        <p className="text-xs font-semibold text-muted-foreground">
                          {t("recitation.pronunciation.title")}
                        </p>
                        <ul className="mt-1 list-disc space-y-0.5 ps-4 text-xs text-foreground">
                          {notes.map((note, index) => (
                            <li key={`${note.errorClass}-${index}`}>
                              <PronunciationNoteLabel note={note} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    );
  };

  const columns = [
    {
      key: "date",
      title: t("recitation.history.date"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (entry: RecitationHistoryEntry) => (
        <div className="flex flex-col items-center gap-0.5 text-xs text-muted-foreground">
          <span>{dateLabel(entry)}</span>
          <span>{timeLabel(entry)}</span>
        </div>
      ),
    },
    {
      key: "surah",
      title: t("recitation.history.surah"),
      align: "center" as const,
      render: (entry: RecitationHistoryEntry) => (
        <span className="text-lg font-semibold text-foreground">
          {surahName(entry)}
        </span>
      ),
    },
    {
      key: "passage",
      title: t("recitation.history.passage"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (entry: RecitationHistoryEntry) => (
        <span className="text-muted-foreground">{passageLabel(entry)}</span>
      ),
    },
    {
      key: "ayahs",
      title: t("recitation.history.ayahs"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (entry: RecitationHistoryEntry) => (
        <span className="tabular-nums text-foreground">
          {numberFormat.format(historyEntryLength(entry))}
        </span>
      ),
    },
    {
      key: "score",
      title: t("recitation.history.score"),
      align: "center" as const,
      render: (entry: RecitationHistoryEntry) => (
        <span className="font-bold tabular-nums text-primary">
          {scoreLabel(entry)}
        </span>
      ),
    },
    {
      key: "result",
      title: t("recitation.history.result"),
      align: "center" as const,
      render: (entry: RecitationHistoryEntry) => renderStatus(entry),
    },
  ];

  const actions = [
    {
      icon: <IconPlayerPlay className="h-4 w-4" />,
      label: t("recitation.history.reciteAgain"),
      variant: "primary" as const,
      onClick: handleRecite,
    },
    {
      icon: <IconTrash className="h-4 w-4" />,
      label: t("recitation.history.delete"),
      variant: "destructive" as const,
      onClick: (entry: RecitationHistoryEntry) => setDeleteTarget(entry),
    },
    {
      icon: <AppIcon icon={IconChevronDown} className="h-4 w-4" />,
      label: t("recitation.history.toggleDetails"),
      onClick: () => {},
      customRender: (entry: RecitationHistoryEntry) => (
        <span className="hidden md:inline-flex">
          <IconButton
            label={t(
              expandedId === entry.id
                ? "recitation.history.collapse"
                : "recitation.history.expand",
            )}
            variant="ghost"
            size="sm"
            className="hover:scale-110"
            onClick={(event) => {
              event.stopPropagation();
              toggleExpanded(entry.id);
            }}
          >
            <AppIcon
              icon={IconChevronDown}
              className={cn(
                "h-4 w-4 transition-transform",
                expandedId === entry.id && "rotate-180",
              )}
            />
          </IconButton>
        </span>
      ),
    },
  ];

  const sortOptions: FilterOption[] = SORT_OPTIONS.map((option) => ({
    value: option,
    label: t(SORT_LABEL_KEYS[option]),
  }));

  const statusOptions: FilterOption[] = STATUS_OPTIONS.map((option) => ({
    value: option,
    label: t(STATUS_LABEL_KEYS[option]),
  }));

  return (
    <PageShell width="content">
      <PageHeader
        title={t("recitation.history.title")}
        subtitle={t("recitation.history.subtitle")}
      />

      {!hydrated ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <LoadingMark />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<MicCheckIcon width={36} height={36} />}
          title={t("recitation.history.empty")}
          description={t("recitation.history.emptyHint")}
          action={
            <LocalizedLink
              href="/recitation"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25"
            >
              {t("recitation.history.start")}
            </LocalizedLink>
          }
        />
      ) : (
        <>
          <section className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard
              label={t("recitation.history.average")}
              value={
                stats.averageAccuracy === null
                  ? "—"
                  : t("recitation.history.percent", {
                      value: stats.averageAccuracy,
                    })
              }
              highlight
            />
            <StatCard
              label={t("recitation.history.words")}
              value={numberFormat.format(stats.attemptedWords)}
            />
            <StatCard
              label={t("recitation.history.sessions")}
              value={numberFormat.format(stats.sessions)}
            />
            <StatCard
              label={t("recitation.history.surahs")}
              value={numberFormat.format(stats.surahs)}
            />
            <StatCard
              label={t("recitation.history.mistakes")}
              value={numberFormat.format(stats.totalMistakes)}
            />
          </section>

          <div className="surface-card mb-6 flex items-stretch overflow-hidden">
            <div className="flex-1 px-4 py-3 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                {t("recitation.history.fullSurahsShort")}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                {numberFormat.format(stats.fullSurahs)}
              </p>
            </div>
            <span
              className="w-px self-stretch bg-border/60"
              aria-hidden="true"
            />
            <div className="flex-1 px-4 py-3 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                {t("recitation.history.rangesShort")}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                {numberFormat.format(stats.ranges)}
              </p>
            </div>
          </div>

          <div
            className="sticky z-30 -mx-2 mb-4 border-b border-border/60 bg-background/90 px-2 py-3 backdrop-blur-xl"
            style={{ top: mainNavbarOffset }}
          >
            <div className="grid gap-3 sm:max-w-xl sm:grid-cols-2">
              <FilterDropdown
                label={t("recitation.history.sort")}
                selectedLabel={t(SORT_LABEL_KEYS[sort])}
                isOpen={sortOpen}
                setIsOpen={setSortOpen}
                items={sortOptions}
                onSelect={(value) => setSort(value as HistorySort)}
              />
              <FilterDropdown
                label={t("recitation.history.filterStatus")}
                selectedLabel={t(STATUS_LABEL_KEYS[statusFilter])}
                isOpen={statusOpen}
                setIsOpen={setStatusOpen}
                items={statusOptions}
                onSelect={(value) =>
                  setStatusFilter(value as HistoryStatusFilter)
                }
              />
            </div>
          </div>

          {sorted.length === 0 ? (
            <EmptyState
              title={t("recitation.history.noFilterResults")}
              description={t("recitation.history.noFilterResultsHint")}
            />
          ) : (
            <DataTable
              columns={columns}
              data={sorted}
              keyExtractor={(entry) => entry.id}
              actions={actions}
              preserveOrder
              expandedKey={expandedId}
              renderExpanded={renderDetails}
              onRowClick={(entry) => toggleExpanded(entry.id)}
              rowClassName={(entry) =>
                expandedId === entry.id ? "bg-primary/5" : ""
              }
              renderMobileCard={(entry) => {
                const isExpanded = expandedId === entry.id;
                const length = historyEntryLength(entry);

                return (
                  <MobileRecordCard
                    title={surahName(entry)}
                    subtitle={`${passageLabel(entry)} / ${numberFormat.format(
                      length,
                    )} ${ayahCountUnit(length, language)}`}
                    aside={
                      <>
                        <p className="text-lg font-bold tabular-nums text-primary">
                          {scoreLabel(entry)}
                        </p>
                        {renderStatus(entry)}
                      </>
                    }
                    meta={
                      <>
                        {dateLabel(entry)} / {timeLabel(entry)}
                      </>
                    }
                    onToggle={() => toggleExpanded(entry.id)}
                    expanded={isExpanded}
                    detailsId={`history-card-details-${entry.id}`}
                    actions={
                      <>
                        <button
                          type="button"
                          onClick={() => handleRecite(entry)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                        >
                          <AppIcon icon={IconPlayerPlay} className="text-sm" />
                          {t("recitation.history.reciteAgain")}
                        </button>
                        <div className="flex items-center gap-1">
                          <IconButton
                            label={t("recitation.history.delete")}
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeleteTarget(entry)}
                          >
                            <IconTrash className="h-4 w-4" />
                          </IconButton>
                          <IconButton
                            label={t(
                              isExpanded
                                ? "recitation.history.collapse"
                                : "recitation.history.expand",
                            )}
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleExpanded(entry.id)}
                          >
                            <AppIcon
                              icon={IconChevronDown}
                              className={cn(
                                "h-4 w-4 transition-transform",
                                isExpanded && "rotate-180",
                              )}
                            />
                          </IconButton>
                        </div>
                      </>
                    }
                  >
                    {renderDetails(entry)}
                  </MobileRecordCard>
                );
              }}
              clearAllAction={{
                label: t("recitation.history.deleteAll"),
                onClick: handleDeleteAll,
                confirmationTitle: t("recitation.history.deleteAllTitle"),
                confirmationDescription: t("recitation.history.deleteAllBody"),
                confirmText: t("recitation.history.confirmDelete"),
                cancelText: t("recitation.history.cancel"),
              }}
              maxHeight="60vh"
            />
          )}
        </>
      )}

      <DeleteConfirmModal
        isOpen={deleteTarget !== null}
        title={t("recitation.history.deleteOneTitle")}
        description={t("recitation.history.deleteOneBody")}
        confirmText={t("recitation.history.confirmDelete")}
        cancelText={t("recitation.history.cancel")}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}

function StatCard({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "surface-card px-3 py-3 text-center",
        highlight && "border-primary/30 bg-primary/5",
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}
