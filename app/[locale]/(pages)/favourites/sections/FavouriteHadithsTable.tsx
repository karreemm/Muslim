"use client";

import React, { useState } from "react";
import { useFavoriteHadiths } from "../../../../../context/favourites/FavoriteHadithsContext";
import { useLanguage } from "../../../../../context/general/LanguageContext";
import { useRouter } from "next/navigation";
import { useOffline } from "@/context/features/OfflineContext";
import { isOfflineNow } from "@/lib/offline/navigation";
import { Modal } from "@/components/ui/Modal";

import DataTable from "@/components/general/DataTable";
import { ExpandableText } from "@/components/general/ExpandableText";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import { hadithBooks } from "../../../../../constants/hadithData";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import ShareModal from "@/components/modals/ShareModal";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { IconButton } from "@/components/ui/IconButton";
import { IconExternalLink, IconShare, IconTrash } from "@tabler/icons-react";

export default function FavouriteHadithsTable() {
  const { favoriteHadiths, removeFavoriteHadith } = useFavoriteHadiths();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { isOnline } = useOffline();
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [offlineHadith, setOfflineHadith] = useState<any | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const toggleExpanded = (key: string) => {
    setExpandedKey((current) => (current === key ? null : key));
  };

  const handleNavigate = (hadith: any) => {
    if (!isOnline || isOfflineNow()) {
      setOfflineHadith(hadith);
      return;
    }
    const hadithNumber = hadith.numberEn;
    const chapterId = hadith.chapterId;

    if (chapterId) {
      router.push(
        localizePath(
          language,
          `/read-hadith/book/${hadith.bookId}/chapter/${chapterId}?hadith=${hadithNumber}`,
        ),
      );
    } else {
      router.push(
        localizePath(
          language,
          `/read-hadith/book/${hadith.bookId}?hadith=${hadithNumber}`,
        ),
      );
    }
  };

  const getBookName = (bookId: string) => {
    const book = hadithBooks.find((b) => b.id === bookId);
    return language === "ar" ? book?.name_ar : book?.name_en;
  };

  const getShareUrl = (item: any) => {
    const path = item.chapterId
      ? localizePath(
          language,
          `/read-hadith/book/${item.bookId}/chapter/${item.chapterId}?hadith=${item.numberEn}`,
        )
      : localizePath(
          language,
          `/read-hadith/book/${item.bookId}?hadith=${item.numberEn}`,
        );

    return typeof window !== "undefined"
      ? `${window.location.origin}${path}`
      : `${SITE_URL}${path}`;
  };

  const columns = [
    {
      key: "number",
      title: t("favourites.hadith.hadithNo"),
      align: "center" as const,
      width: "120px",
      render: (item: any, idx: number) => (
        <div className="flex flex-col items-center gap-1">
          {idx === 0 && (
            <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full font-medium border border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="mt-0.5">{t("common.latest")}</span>
            </span>
          )}
          <span className="font-mono font-medium text-foreground">
            {language === "ar" ? item.numberAr : item.numberEn}
          </span>
        </div>
      ),
    },
    {
      key: "book",
      title: t("common.book"),
      align: "center" as const,
      render: (item: any) => (
        <span className="font-medium text-foreground">
          {getBookName(item.bookId)}
        </span>
      ),
    },
    {
      key: "text",
      title: t("common.text"),
      align: "left" as const,
      hiddenOnMobile: true,
      render: (item: any) => (
        <div
          dir="rtl"
          className="max-w-md truncate text-muted-foreground leading-relaxed"
        >
          {item.text}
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
    <div className="px-4 md:px-8">
      <DataTable
        columns={columns}
        data={favoriteHadiths}
        keyExtractor={(item) => `${item.bookId}-${item.numberEn}`}
        actions={actions}
        emptyTitle={t("favourites.hadith.noFavourites")}
        renderMobileCard={(item, idx) => {
          const key = `${item.bookId}-${item.numberEn}`;
          const isExpanded = expandedKey === key;

          return (
            <MobileRecordCard
              title={getBookName(item.bookId ?? "") ?? item.bookId ?? ""}
              badge={
                idx === 0 ? (
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                    <span className="mt-0.5">{t("common.latest")}</span>
                  </span>
                ) : undefined
              }
              subtitle={
                <ExpandableText
                  text={item.text}
                  expanded={isExpanded}
                  onToggle={() => toggleExpanded(key)}
                  className="text-base leading-relaxed text-foreground/80"
                  showAllLabel={t("common.showAll")}
                  showLessLabel={t("common.showLess")}
                />
              }
              aside={
                <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-full border border-border bg-secondary/50 px-2 font-mono font-medium text-foreground">
                  {language === "ar" ? item.numberAr : item.numberEn}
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
        clearAllAction={
          favoriteHadiths.length > 0
            ? {
                label: t("favourites.hadith.clearAllHadith"),
                onClick: () => {
                  favoriteHadiths.forEach((hadith) =>
                    removeFavoriteHadith(hadith.numberEn, hadith.bookId),
                  );
                },
                confirmationTitle: t("common.confirmDeletion"),
                confirmationDescription: t("favourites.hadith.clearAllConfirm"),
              }
            : undefined
        }
        maxHeight="60vh"
      />

      <Modal
        open={offlineHadith !== null}
        onClose={() => setOfflineHadith(null)}
        title={
          offlineHadith
            ? `${t("offline.savedHadithTitle")} — ${
                getBookName(offlineHadith.bookId ?? "") ?? ""
              } ${language === "ar" ? offlineHadith.numberAr : offlineHadith.numberEn}`
            : t("offline.savedHadithTitle")
        }
        description={t("offline.offlineCopy")}
        size="lg"
        closeLabel={t("common.close")}
      >
        {offlineHadith ? (
          <div className="mt-4 space-y-4">
            {offlineHadith.text ? (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("offline.savedTextArabic")}
                </p>
                <p
                  dir="rtl"
                  lang="ar"
                  className="whitespace-pre-wrap text-base leading-loose text-foreground"
                >
                  {offlineHadith.text}
                </p>
              </div>
            ) : null}
            {offlineHadith.textEn ? (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("offline.savedTextEnglish")}
                </p>
                <p
                  dir="ltr"
                  lang="en"
                  className="whitespace-pre-wrap text-sm leading-relaxed text-foreground"
                >
                  {offlineHadith.textEn}
                </p>
              </div>
            ) : null}
            {!offlineHadith.textEn ? (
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
        description={t("favourites.hadith.removeConfirm")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onConfirm={() => {
          if (deleteTarget) {
            removeFavoriteHadith(deleteTarget.numberEn, deleteTarget.bookId);
          }
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
