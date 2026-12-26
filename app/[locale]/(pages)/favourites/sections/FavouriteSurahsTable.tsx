"use client";

import React, { useEffect, useState } from "react";
import { useFavoriteSurahs } from "../../../../../context/favourites/FavoriteSurahsContext";
import { useLanguage } from "../../../../../context/general/LanguageContext";
import { useRouter } from "next/navigation";

import DataTable from "@/components/general/DataTable";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import ShareModal from "../../../../../components/modals/ShareModal";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { isOfflineNow } from "@/lib/offline/navigation";
import { SITE_URL } from "@/lib/site";
import { getReciterNameBySourceId } from "@/lib/reciters/registry";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { IconButton } from "@/components/ui/IconButton";
import { IconExternalLink, IconShare, IconTrash } from "@tabler/icons-react";

export default function FavouriteSurahsTable() {
  const { favoriteSurahs, removeFavoriteSurah } = useFavoriteSurahs();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [shareUrls, setShareUrls] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  useEffect(() => {
    const urls: Record<string, string> = {};
    favoriteSurahs.forEach((surah) => {
      urls[surah.number] = `${SITE_URL}${localizePath(
        language,
        `/listen-quran/reciter/${surah.reciterId}?surah=${surah.number}`,
      )}`;
    });
    setShareUrls(urls);
  }, [favoriteSurahs, language]);

  const handleNavigate = (surah: any) => {
    if (isOfflineNow()) {
      // The reader layout/fonts are cached with the optional Quran download.
      window.location.assign(
        localizePath(language, `/read-quran/surah/${surah.number}`),
      );
      return;
    }
    router.push(
      localizePath(
        language,
        `/listen-quran/reciter/${surah.reciterId}?surah=${surah.number}`,
      ),
    );
  };

  const columns = [
    {
      key: "name",
      title: t("common.surah"),
      align: "center" as const,
      render: (item: any) => (
        <div className="flex flex-col items-center gap-1">
          <span className="font-semibold text-foreground">
            {language === "ar" ? item.nameAr : item.nameEn}
          </span>
        </div>
      ),
    },
    {
      key: "reciter",
      title: t("common.reciter"),
      align: "center" as const,
      render: (item: any) => (
        <span className="text-muted-foreground">
          {getReciterNameBySourceId(item.reciterId, language) ??
            (language === "ar" ? item.reciterNameAr : item.reciterNameEn)}
        </span>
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
      customRender: (item: any) =>
        shareUrls[item.number] ? (
          <ShareModal url={shareUrls[item.number]} />
        ) : null,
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
        data={favoriteSurahs}
        keyExtractor={(item) => `${item.number}-${item.reciterId}`}
        actions={actions}
        emptyTitle={t("favourites.surah.noFavourites")}
        renderMobileCard={(item) => (
          <MobileRecordCard
            title={language === "ar" ? item.nameAr : item.nameEn}
            subtitle={
              getReciterNameBySourceId(item.reciterId, language) ??
              (language === "ar" ? item.reciterNameAr : item.reciterNameEn)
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
                  {shareUrls[item.number] ? (
                    <ShareModal url={shareUrls[item.number]} />
                  ) : null}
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
        clearAllAction={
          favoriteSurahs.length > 0
            ? {
                label: t("favourites.surah.clearAllSurahs"),
                onClick: () => {
                  favoriteSurahs.forEach((surah) =>
                    removeFavoriteSurah(surah.number, surah.reciterId),
                  );
                },
                confirmationTitle: t("common.confirmDeletion"),
                confirmationDescription: t("favourites.surah.clearAllConfirm"),
              }
            : undefined
        }
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title={t("common.confirmDeletion")}
        description={t("favourites.surah.removeConfirm")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onConfirm={() => {
          if (deleteTarget) {
            removeFavoriteSurah(deleteTarget.number, deleteTarget.reciterId);
          }
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
