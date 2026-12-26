"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import DataTable from "@/components/general/DataTable";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { KhatmaNameModal } from "@/components/khatmat/KhatmaNameModal";
import KhatmaActivityHeatmap from "@/components/khatmat/KhatmaActivityHeatmap";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconButton } from "@/components/ui/IconButton";
import { useLanguage } from "@/context/general/LanguageContext";
import { useKhatmat } from "@/context/features/KhatmatContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { defaultKhatmaNames } from "@/lib/khatmat";
import { localizePath } from "@/lib/i18n";
import { showAppLoader } from "@/lib/loading";
import { navigateOfflineAware } from "@/lib/offline/navigation";
import { toArabicNumber } from "@/utils/helpers";
import type { Khatma } from "@/types/khatma";
import { IconExternalLink, IconPencil, IconTrash } from "@tabler/icons-react";

export default function KhatmatTable() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const {
    khatmas,
    latestKhatma,
    isHydrated,
    updateKhatma,
    removeKhatma,
  } = useKhatmat();

  const [editTarget, setEditTarget] = useState<Khatma | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Khatma | null>(null);

  const localizedNumber = (value: number) =>
    language === "ar" ? toArabicNumber(value) : `${value}`;
  const localeTag = language === "ar" ? "ar-EG" : "en-US";

  const displayKhatmas = useMemo(
    () => [...khatmas].sort((a, b) => a.updatedAt - b.updatedAt),
    [khatmas],
  );

  const handleContinue = (khatma: Khatma) => {
    showAppLoader();
    navigateOfflineAware(
      router,
      localizePath(language, `/read-quran/khatma/${khatma.id}`),
    );
  };

  const columns = [
    {
      key: "name",
      title: t("khatmat.name"),
      align: "center" as const,
      render: (item: Khatma) => (
        <div className="flex flex-col items-center gap-1">
          {latestKhatma?.id === item.id && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              <span className="mt-0.5">{t("khatmat.latest")}</span>
            </span>
          )}
          <span className="font-semibold text-foreground">
            {language === "ar" ? item.nameAr : item.nameEn}
          </span>
        </div>
      ),
    },
    {
      key: "position",
      title: t("khatmat.position"),
      align: "center" as const,
      render: (item: Khatma) => (
        <div className="flex flex-col items-center gap-0.5">
          <span className="font-semibold text-foreground">
            {t("khatmat.page", {
              number: localizedNumber(item.anchor?.page ?? item.page),
            })}
          </span>
          {item.anchor ? (
            <span className="text-xs text-muted-foreground">
              {t("khatmat.ayah", {
                number: localizedNumber(item.anchor.ayahNumber),
              })}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "progress",
      title: t("khatmat.progress"),
      align: "center" as const,
      render: (item: Khatma) => (
        <div className="flex items-center justify-center gap-2">
          <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${item.percent}%` }}
            />
          </div>
          <span className="w-10 text-xs font-semibold tabular-nums text-foreground">
            {localizedNumber(item.percent)}%
          </span>
        </div>
      ),
    },
    {
      key: "updated",
      title: t("khatmat.updated"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (item: Khatma) => {
        const updatedAt = new Date(item.updatedAt);
        return (
          <div className="flex flex-col items-center gap-0.5 text-xs text-muted-foreground">
            <span>
              {new Intl.DateTimeFormat(localeTag, {
                dateStyle: "medium",
              }).format(updatedAt)}
            </span>
            <span>
              {new Intl.DateTimeFormat(localeTag, {
                timeStyle: "short",
              }).format(updatedAt)}
            </span>
          </div>
        );
      },
    },
  ];

  const actions = [
    {
      icon: <IconExternalLink className="h-4 w-4" />,
      label: t("khatmat.continue"),
      variant: "primary" as const,
      onClick: handleContinue,
    },
    {
      icon: <IconPencil className="h-4 w-4" />,
      label: t("common.edit"),
      variant: "ghost" as const,
      onClick: (item: Khatma) => setEditTarget(item),
    },
    {
      icon: <IconTrash className="h-4 w-4" />,
      label: t("common.remove"),
      variant: "destructive" as const,
      onClick: (item: Khatma) => setDeleteTarget(item),
    },
  ];

  const editDefaults = editTarget
    ? defaultKhatmaNames(editTarget.ordinal)
    : defaultKhatmaNames(1);

  return (
    <PageShell>
      <PageHeader title={t("khatmat.title")} subtitle={t("khatmat.subtitle")} />

      <KhatmaActivityHeatmap khatmas={khatmas} />

      <DataTable
        columns={columns}
        data={displayKhatmas}
        keyExtractor={(item) => item.id}
        actions={actions}
        isLoading={!isHydrated}
        emptyTitle={t("khatmat.emptyTitle")}
        emptyDescription={t("khatmat.emptyDescription")}
        maxHeight="60vh"
        renderMobileCard={(item) => {
          const updatedAt = new Date(item.updatedAt);
          const isLatest = latestKhatma?.id === item.id;

          return (
            <MobileRecordCard
              title={language === "ar" ? item.nameAr : item.nameEn}
              badge={
                isLatest ? (
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                    <span className="mt-0.5">{t("khatmat.latest")}</span>
                  </span>
                ) : undefined
              }
              subtitle={
                item.anchor
                  ? `${t("khatmat.page", {
                      number: localizedNumber(item.anchor.page ?? item.page),
                    })} / ${t("khatmat.ayah", {
                      number: localizedNumber(item.anchor.ayahNumber),
                    })}`
                  : t("khatmat.page", {
                      number: localizedNumber(item.page),
                    })
              }
              aside={
                <div className="flex items-center gap-2">
                  <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {localizedNumber(item.percent)}%
                  </span>
                </div>
              }
              meta={
                <>
                  {new Intl.DateTimeFormat(localeTag, {
                    dateStyle: "medium",
                  }).format(updatedAt)}
                  {" / "}
                  {new Intl.DateTimeFormat(localeTag, {
                    timeStyle: "short",
                  }).format(updatedAt)}
                </>
              }
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => handleContinue(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    <IconExternalLink className="h-4 w-4" />
                    {t("khatmat.continue")}
                  </button>
                  <div className="flex items-center gap-1">
                    <IconButton
                      label={t("common.edit")}
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditTarget(item)}
                    >
                      <IconPencil className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label={t("common.remove")}
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <IconTrash className="h-4 w-4" />
                    </IconButton>
                  </div>
                </>
              }
            />
          );
        }}
      />

      <KhatmaNameModal
        open={!!editTarget}
        mode="edit"
        defaultNameAr={editDefaults.nameAr}
        defaultNameEn={editDefaults.nameEn}
        initialNameAr={editTarget?.nameAr}
        initialNameEn={editTarget?.nameEn}
        initialWird={
          editTarget
            ? {
                enabled: editTarget.wird?.enabled ?? false,
                unit: editTarget.wird?.unit ?? "rub",
                amount: editTarget.wird?.amount ?? 1,
              }
            : null
        }
        onClose={() => setEditTarget(null)}
        onConfirm={(result) => {
          if (editTarget) updateKhatma(editTarget.id, result);
          setEditTarget(null);
        }}
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title={t("khatmat.deleteTitle")}
        description={t("khatmat.deleteDescription", {
          name: deleteTarget
            ? language === "ar"
              ? deleteTarget.nameAr
              : deleteTarget.nameEn
            : "",
        })}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onConfirm={() => {
          if (deleteTarget) removeKhatma(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
