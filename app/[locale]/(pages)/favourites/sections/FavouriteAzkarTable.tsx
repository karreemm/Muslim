"use client";

import React, { useState } from "react";
import { useFavoriteAzkar } from "../../../../../context/favourites/FavoriteAzkarContext";
import { useLanguage } from "../../../../../context/general/LanguageContext";
import { useRouter } from "next/navigation";

import DataTable from "@/components/general/DataTable";
import { ExpandableText } from "@/components/general/ExpandableText";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import { toArabicNumber } from "../../../../../utils/helpers";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { navigateOfflineAware } from "@/lib/offline/navigation";
import { SITE_URL } from "@/lib/site";
import {
  getAzkarCategoryTitleSync,
  resolveAzkarCategoryId,
} from "@/lib/services/azkar/GetAzkar";
import ShareModal from "@/components/modals/ShareModal";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { IconButton } from "@/components/ui/IconButton";
import { IconExternalLink, IconShare, IconTrash } from "@tabler/icons-react";

export default function FavouriteAzkarTable() {
  const { favoriteAzkar, removeFavoriteAzkar } = useFavoriteAzkar();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const toggleExpanded = (key: string) => {
    setExpandedKey((current) => (current === key ? null : key));
  };

  const categoryIdFor = (zekr: any) =>
    resolveAzkarCategoryId(zekr.categoryId ?? zekr.category);

  const handleNavigate = (zekr: any) => {
    navigateOfflineAware(
      router,
      localizePath(
        language,
        `/azkar/category/${categoryIdFor(zekr)}?zekr=${zekr.number}`,
      ),
    );
  };

  const getCategoryName = (categoryId: string) =>
    getAzkarCategoryTitleSync(categoryId, language);

  const getShareUrl = (zekr: any) => {
    const categoryId = categoryIdFor(zekr);
    const path = localizePath(
      language,
      `/azkar/category/${categoryId}?zekr=${zekr.number}`,
    );

    return typeof window !== "undefined"
      ? `${window.location.origin}${path}`
      : `${SITE_URL}${path}`;
  };

  const columns = [
    {
      key: "number",
      title: t("favourites.azkar.zekrNo"),
      align: "center" as const,
      width: "100px",
      render: (item: any, idx: number) => (
        <div className="flex flex-col items-center gap-1">
          {idx === 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              <span className="mt-0.5">{t("common.latest")}</span>
            </span>
          )}
          <span className="font-mono font-medium text-foreground">
            {language === "en" ? item.number : toArabicNumber(item.number)}
          </span>
        </div>
      ),
    },
    {
      key: "category",
      title: t("common.category"),
      align: "center" as const,
      render: (item: any) => (
        <span className="inline-flex items-center rounded-full border border-border bg-secondary/50 px-3 py-1 text-sm font-medium text-foreground">
          {getCategoryName(categoryIdFor(item))}
        </span>
      ),
    },
    {
      key: "content",
      title: t("common.text"),
      align: "center" as const,
      hiddenOnMobile: true,
      render: (item: any) => (
        <div
          dir={language === "ar" ? "rtl" : "ltr"}
          className="max-w-md truncate leading-relaxed text-muted-foreground"
        >
          {item.content}
        </div>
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
      customRender: (item: any) => {
        const url = getShareUrl(item);
        return url ? <ShareModal url={url} /> : null;
      },
    },
    {
      icon: <IconTrash className="h-4 w-4" />,
      label: t("common.remove"),
      variant: "destructive" as const,
      onClick: (item: any) => setDeleteTarget(item),
    },
  ];

  return (
    <div className="px-4 md:px-8">
      <DataTable
        columns={columns}
        data={favoriteAzkar}
        keyExtractor={(item) => `${item.categoryId ?? item.category}-${item.number}`}
        actions={actions}
        emptyTitle={t("favourites.azkar.noFavourites")}
        renderMobileCard={(item, idx) => {
          const key = `${item.categoryId ?? item.category}-${item.number}`;
          const isExpanded = expandedKey === key;

          return (
            <MobileRecordCard
              title={getCategoryName(categoryIdFor(item))}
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
                  text={item.content}
                  expanded={isExpanded}
                  onToggle={() => toggleExpanded(key)}
                  className="text-base leading-relaxed text-foreground/80"
                  showAllLabel={t("common.showAll")}
                  showLessLabel={t("common.showLess")}
                />
              }
              aside={
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/50 font-mono font-medium text-foreground">
                  {language === "en"
                    ? item.number
                    : toArabicNumber(item.number)}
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
                    {getShareUrl(item) ? (
                      <ShareModal url={getShareUrl(item)} />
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
          );
        }}
        clearAllAction={
          favoriteAzkar.length > 0
            ? {
                label: t("favourites.azkar.clearAllAzkar"),
                onClick: () => {
                  favoriteAzkar.forEach((zekr) =>
                    removeFavoriteAzkar(
                      zekr.number || 0,
                      zekr.categoryId ?? zekr.category,
                    ),
                  );
                },
                confirmationTitle: t("common.confirmDeletion"),
                confirmationDescription: t("favourites.azkar.clearAllConfirm"),
              }
            : undefined
        }
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        title={t("common.confirmDeletion")}
        description={t("favourites.azkar.removeConfirm")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        isProcessing={false}
        onConfirm={() => {
          if (deleteTarget) {
            removeFavoriteAzkar(
              deleteTarget.number,
              deleteTarget.categoryId ?? deleteTarget.category,
            );
          }
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
