"use client";

import React, { useState } from "react";
import { useSavedAyahs } from "../../../../context/features/SavedAyahsContext";
import { useLanguage } from "../../../../context/general/LanguageContext";
import { useRouter } from "next/navigation";

import DataTable from "@/components/general/DataTable";
import { ExpandableText } from "@/components/general/ExpandableText";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconButton } from "@/components/ui/IconButton";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import ShareModal from "@/components/modals/ShareModal";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { showAppLoader } from "@/lib/loading";
import { navigateOfflineAware } from "@/lib/offline/navigation";
import { IconExternalLink, IconShare, IconTrash } from "@tabler/icons-react";

export default function SavedAyahsTable() {
  const { savedAyahs, removeAyah, clearSavedAyahs } = useSavedAyahs();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const displayText = (text: string) =>
    text.replace(/\s*(?:\d+|[٠-٩]+)\s*$/u, "").trim();

  const toggleExpanded = (key: string) => {
    setExpandedKey((current) => (current === key ? null : key));
  };

  const handleNavigate = (ayah: any) => {
    const href = localizePath(
      language,
      `/read-quran/surah/${ayah.SurahNumber}?ayah=${ayah.ayahNumberEn}`,
    );

    // Paint the themed cover before the route changes so the ayah is only
    // revealed once the reader has settled on it.
    showAppLoader();
    requestAnimationFrame(() => navigateOfflineAware(router, href));
  };

  const getShareUrl = (ayah: any) => {
    const path = localizePath(
      language,
      `/read-quran/surah/${ayah.SurahNumber}?ayah=${ayah.ayahNumberEn}`,
    );

    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return `${SITE_URL}${path}`;
  };

  const columns = [
    {
      key: "surah",
      title: t("common.surahWithNoAll"),
      align: "center" as const,
      render: (item: any, idx: number) => (
        <div className="flex flex-col items-center gap-1">
          {idx === 0 && (
            <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full font-medium border border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="mt-0.5">{t("common.latest")}</span>
            </span>
          )}
          <span className="font-semibold text-foreground">
            {language === "ar" ? item.surahNameAr : item.surahNameEn}
          </span>
        </div>
      ),
    },
    {
      key: "ayahNumber",
      title: t("savedAyahs.ayahNumber"),
      align: "center" as const,
      render: (item: any) => (
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-secondary/50 text-foreground font-mono font-medium border border-border">
          {language === "ar" ? item.ayahNumberAr : item.ayahNumberEn}
        </span>
      ),
    },
    {
      key: "text",
      title: t("common.ayahs"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (item: any) => (
        <div
          dir="rtl"
          className="max-w-md truncate quran-text text-muted-foreground"
        >
          {displayText(item.text)}
        </div>
      ),
    },
  ];

  const actions = [
    {
      icon: <IconExternalLink className="w-4 h-4" />,
      label: t("common.goTo"),
      variant: "primary" as const,
      onClick: handleNavigate,
    },
    {
      icon: <IconShare className="w-4 h-4" />,
      label: t("common.share"),
      variant: "ghost" as const,
      onClick: () => {},
      customRender: (item: any) => <ShareModal url={getShareUrl(item)} />,
    },
    {
      icon: <IconTrash className="w-4 h-4" />,
      label: t("common.remove"),
      variant: "destructive" as const,
      onClick: (item: any) => setDeleteTarget(item),
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title={t("savedAyahs.title")}
        subtitle={t("savedAyahs.subtitle")}
      />

      <DataTable
        columns={columns}
        data={savedAyahs}
        keyExtractor={(item) => `${item.SurahNumber}-${item.ayahNumberEn}`}
        actions={actions}
        emptyTitle={t("savedAyahs.noSavedAyahs")}
        clearAllAction={
          savedAyahs.length > 0
            ? {
                label: t("savedAyahs.clearAll"),
                onClick: clearSavedAyahs,
                confirmationTitle: t("common.confirmDeletion"),
                confirmationDescription: t("savedAyahs.clearAllConfirm"),
              }
            : undefined
        }
        maxHeight="60vh"
        renderMobileCard={(item) => {
          const key = `${item.SurahNumber}-${item.ayahNumberEn}`;
          const isExpanded = expandedKey === key;

          return (
            <MobileRecordCard
              title={language === "ar" ? item.surahNameAr : item.surahNameEn}
              subtitle={
                <ExpandableText
                  text={displayText(item.text)}
                  expanded={isExpanded}
                  onToggle={() => toggleExpanded(key)}
                  className="quran-text text-base text-foreground/80"
                  showAllLabel={t("common.showAll")}
                  showLessLabel={t("common.showLess")}
                />
              }
              aside={
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50 font-mono font-medium text-foreground">
                  {language === "ar" ? item.ayahNumberAr : item.ayahNumberEn}
                </span>
              }
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => handleNavigate(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    <IconExternalLink className="h-4 w-4" />
                    {t("common.goTo")}
                  </button>
                  <div className="flex items-center gap-1">
                    <ShareModal url={getShareUrl(item)} />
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

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title={t("common.confirmDeletion")}
        description={t("savedAyahs.removeConfirm")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onConfirm={() => {
          if (deleteTarget) {
            removeAyah(deleteTarget);
          }
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
