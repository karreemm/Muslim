"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconExternalLink, IconShare, IconTrash } from "@tabler/icons-react";

import DataTable from "@/components/general/DataTable";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import ShareModal from "@/components/modals/ShareModal";
import { AppIcon } from "@/components/icons/AppIcon";
import { IconButton } from "@/components/ui/IconButton";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import { useOffline } from "@/context/features/OfflineContext";
import { useLanguage } from "@/context/general/LanguageContext";
import {
  useSavedTafsir,
  type SavedTafsirItem,
} from "@/context/features/SavedTafsirContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { surahNames } from "@/constants/quranData";
import { localizePath } from "@/lib/i18n";
import { isOfflineNow } from "@/lib/offline/navigation";
import { showAppLoader } from "@/lib/loading";
import { SITE_URL } from "@/lib/site";
import { getTafsirBookBySlug, tafsirBookName } from "@/lib/tafsir/books";
import { toArabicNumber } from "@/utils/helpers";

export default function SavedTafsirTable() {
  const { savedTafsir, removeTafsir, clearSavedTafsir } = useSavedTafsir();
  const { language } = useLanguage() as { language: "ar" | "en" };
  const { t } = useTranslation();
  const { isOnline } = useOffline();
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<SavedTafsirItem | null>(null);
  const [offlineItem, setOfflineItem] = useState<SavedTafsirItem | null>(null);
  const isArabic = language === "ar";

  const getBookName = (item: SavedTafsirItem) => {
    const book = getTafsirBookBySlug(item.bookSlug);
    return book ? tafsirBookName(book, language) : item.bookSlug;
  };

  const getSurahName = (item: SavedTafsirItem) => {
    const surah = surahNames[item.surahNumber - 1];
    return surah ? (isArabic ? surah.ar : surah.en) : String(item.surahNumber);
  };

  const getReaderPath = (item: SavedTafsirItem) =>
    localizePath(
      language,
      `/read-tafsir/book/${item.bookSlug}/surah/${item.surahNumber}#ayah-${item.ayahNumber}`,
    );

  const handleNavigate = (item: SavedTafsirItem) => {
    if (!isOnline || isOfflineNow()) {
      setOfflineItem(item);
      return;
    }
    showAppLoader();
    requestAnimationFrame(() => router.push(getReaderPath(item)));
  };

  const getShareUrl = (item: SavedTafsirItem) => {
    const path = getReaderPath(item);
    if (typeof window !== "undefined") {
      return `${window.location.origin}${path}`;
    }
    return `${SITE_URL}${path}`;
  };

  const columns = [
    {
      key: "book",
      title: t("tafsir.myTafsir.book"),
      align: "center" as const,
      render: (item: SavedTafsirItem) => (
        <span className="font-semibold text-foreground">{getBookName(item)}</span>
      ),
    },
    {
      key: "surah",
      title: t("tafsir.myTafsir.surah"),
      align: "center" as const,
      render: (item: SavedTafsirItem) => (
        <span className="font-medium text-foreground">{getSurahName(item)}</span>
      ),
    },
    {
      key: "ayah",
      title: t("tafsir.myTafsir.ayah"),
      align: "center" as const,
      render: (item: SavedTafsirItem) => (
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50 font-mono font-medium text-foreground">
          {item.ayahNumber}
        </span>
      ),
    },
    {
      key: "preview",
      title: t("tafsir.myTafsir.preview"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (item: SavedTafsirItem) => (
        <p className="mx-auto max-w-md truncate text-sm text-muted-foreground">
          {item.preview || "—"}
        </p>
      ),
    },
  ];

  const actions = [
    {
      icon: <IconExternalLink className="h-4 w-4" />,
      label: t("common.goTo"),
      variant: "primary" as const,
      onClick: handleNavigate,
    },
    {
      icon: <IconShare className="h-4 w-4" />,
      label: t("common.share"),
      variant: "ghost" as const,
      onClick: () => {},
      customRender: (item: SavedTafsirItem) => <ShareModal url={getShareUrl(item)} />,
    },
    {
      icon: <IconTrash className="h-4 w-4" />,
      label: t("common.remove"),
      variant: "destructive" as const,
      onClick: (item: SavedTafsirItem) => setDeleteTarget(item),
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title={t("tafsir.myTafsir.title")}
        subtitle={t("tafsir.myTafsir.subtitle")}
      />

      <DataTable
        columns={columns}
        data={savedTafsir}
        keyExtractor={(item) =>
          `${item.bookSlug}-${item.surahNumber}-${item.ayahNumber}`
        }
        actions={actions}
        emptyTitle={t("tafsir.myTafsir.emptyTitle")}
        emptyDescription={t("tafsir.myTafsir.emptyDescription")}
        clearAllAction={
          savedTafsir.length > 0
            ? {
                label: t("tafsir.myTafsir.clearAll"),
                onClick: clearSavedTafsir,
                confirmationTitle: t("common.confirmDeletion"),
                confirmationDescription: t("tafsir.myTafsir.clearAllConfirm"),
              }
            : undefined
        }
        maxHeight="60vh"
        renderMobileCard={(item) => (
          <MobileRecordCard
            title={`${getSurahName(item)} | ${t("tafsir.reader.ayahLabel", {
              number: isArabic
                ? toArabicNumber(item.ayahNumber)
                : item.ayahNumber,
            })}`}
            subtitle={
              <div className="space-y-1">
                <p className="font-medium text-foreground/80">{getBookName(item)}</p>
                {item.preview ? (
                  <p className="line-clamp-2">{item.preview}</p>
                ) : null}
              </div>
            }
            aside={
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50 font-mono font-medium text-foreground">
                {item.ayahNumber}
              </span>
            }
            actions={
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                >
                  <AppIcon icon={IconExternalLink} className="text-xs" />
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
        )}
      />

      <Modal
        open={offlineItem !== null}
        onClose={() => setOfflineItem(null)}
        title={
          offlineItem
            ? `${t("offline.savedTafsirTitle")} — ${getBookName(offlineItem)} · ${getSurahName(offlineItem)} ${offlineItem.ayahNumber}`
            : t("offline.savedTafsirTitle")
        }
        description={t("offline.offlineCopy")}
        size="lg"
        closeLabel={t("common.close")}
      >
        {offlineItem ? (
          <div className="mt-4 space-y-3">
            {offlineItem.text || offlineItem.preview ? (
              <p
                dir="auto"
                className="whitespace-pre-wrap text-sm leading-loose text-foreground"
              >
                {offlineItem.text || offlineItem.preview}
              </p>
            ) : null}
            {!offlineItem.text ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("offline.savedTextPending")}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title={t("common.confirmDeletion")}
        description={t("tafsir.myTafsir.removeConfirm")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onConfirm={() => {
          if (deleteTarget) removeTafsir(deleteTarget);
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
