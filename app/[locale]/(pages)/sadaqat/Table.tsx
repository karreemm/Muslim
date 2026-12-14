"use client";

import React, { useState, useEffect } from "react";
import { useSadaqaGarya } from "../../../../context/features/SadaqatContext";

import DataTable from "@/components/general/DataTable";
import { MobileRecordCard } from "@/components/general/MobileRecordCard";
import ShareModal from "../../../../components/modals/ShareModal";
import { useRouter } from "next/navigation";
import { ClipLoader } from "react-spinners";
import Loading from "@/components/general/Loading";
import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { localizePath } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import HasUpdatesCard from "@/components/general/HasUpdatesCard";
import EditSadaqaModal from "./EditSadaqaModal";
import type { DeceasedPerson } from "@/types/sadaqa";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { IconButton } from "@/components/ui/IconButton";
import {
  readLocalDeleteTokens,
  writeLocalDeleteTokens,
} from "@/lib/sadaqaGarya/localDeleteTokens";
import {
  IconExternalLink,
  IconLock,
  IconPencil,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";

export default function DeceasedPersonsTable() {
  const {
    deceasedPersons,
    addDeceasedPerson,
    removeDeceasedPerson,
    isLoading,
    canDeleteDeceased,
    hasDatabaseError,
    retryLoading,
  } = useSadaqaGarya();
  const [shareableUrls, setShareableUrls] = useState<Record<string, string>>(
    {},
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    slug: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>("");
  const [editTarget, setEditTarget] = useState<DeceasedPerson | null>(null);
  const [mounted, setMounted] = useState(false);
  const { language } = useLanguage();
  const { t } = useTranslation();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const urls: Record<string, string> = {};
    deceasedPersons.forEach((person) => {
      const path = localizePath(language, `/sadaqa-garya/${person.slug}`);
      urls[person.slug] =
        typeof window !== "undefined"
          ? `${window.location.origin}${path}`
          : `${SITE_URL}${path}`;
    });
    setShareableUrls(urls);
  }, [deceasedPersons, language]);

  const handleNavigation = (slug: string) => {
    router.push(localizePath(language, `/sadaqa-garya/${slug}`));
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    setDeleteError("");
    try {
      const deleteToken = readLocalDeleteTokens()[deleteTarget.slug] || "";

      const response = await fetch(
        `/api/sadaqa-garya/${encodeURIComponent(deleteTarget.slug)}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: deleteToken
            ? { "x-sadaqa-delete-token": deleteToken }
            : undefined,
        },
      );

      if (!response.ok) {
        let message = t("sadaqa.table.failedDelete");
        try {
          const payload = await response.json();
          if (payload?.error) {
            message =
              response.status === 401
                ? t("sadaqa.table.onlyOwn")
                : payload.error;
          }
        } catch {}
        setDeleteError(message);
        return;
      }

      removeDeceasedPerson(deleteTarget.id);

      const tokens = readLocalDeleteTokens();
      delete tokens[deleteTarget.slug];
      writeLocalDeleteTokens(tokens);

      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (error) {
      console.error("Error deleting:", error);
      setDeleteError(t("sadaqa.table.unexpectedError"));
    } finally {
      setIsDeleting(false);
    }
  };

  const openDeleteModal = (person: any) => {
    setDeleteError("");
    setDeleteTarget({
      id: person.id,
      slug: person.slug,
      name: language === "ar" ? person.nameAr : person.nameEn,
    });
    setIsDeleteModalOpen(true);
  };

  const columns = [
    {
      key: "name",
      title: t("common.name"),
      align: "center" as const,
      render: (item: any, idx: number) => (
        <div className="flex flex-col items-center gap-1">
          {idx === 0 && (
            <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-[10px] px-2 py-0.5 rounded-full font-medium border border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="mt-0.5">{t("common.latest")}</span>
            </span>
          )}
          <span className="font-semibold text-lg text-foreground">
            {language === "ar" ? item.nameAr : item.nameEn}
          </span>
        </div>
      ),
    },
  ];

  const actions = [
    {
      icon: <IconExternalLink className="w-4 h-4" />,
      label: t("common.view"),
      variant: "primary" as const,
      onClick: (item: any) => handleNavigation(item.slug),
    },
    {
      icon: <div className="w-4 h-4" />,
      label: t("common.share"),
      variant: "ghost" as const,
      onClick: () => {},
      customRender: (item: any) =>
        shareableUrls[item.slug] ? (
          <ShareModal url={shareableUrls[item.slug]} />
        ) : null,
    },
    {
      icon: <IconPencil className="w-4 h-4" />,
      label: t("common.edit"),
      variant: "ghost" as const,
      onClick: (item: DeceasedPerson) => setEditTarget(item),
      customRender: (item: DeceasedPerson) =>
        canDeleteDeceased(item.slug) ? (
          <button
            type="button"
            onClick={() => setEditTarget(item)}
            className="text-primary transition-all duration-200 hover:scale-110"
            title={t("common.edit")}
            aria-label={t("common.edit")}
          >
            <IconPencil className="w-4 h-4" />
          </button>
        ) : null,
    },
    {
      icon: <IconTrash className="w-4 h-4" />,
      label: t("common.delete"),
      variant: "destructive" as const,
      onClick: openDeleteModal,
      customRender: (item: any) =>
        canDeleteDeceased(item.slug) ? (
          <button
            onClick={() => openDeleteModal(item)}
            className="transition-all duration-200 text-destructive hover:bg-destructive/10 hover:scale-110"
            title={t("common.delete")}
          >
            <IconTrash className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled
            className="text-muted-foreground/50 cursor-not-allowed"
            title={t("sadaqa.table.cannotDelete")}
          >
            <IconLock className="w-4 h-4" />
          </button>
        ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loading />
      </div>
    );
  }

  if (hasDatabaseError) {
    return (
      <HasUpdatesCard
        mounted={mounted}
        title={t("sadaqa.errors.loadTitle")}
        message={t("sadaqa.errors.loadMessage")}
        backToHomeLabel={t("common.backHome")}
        onBackToHome={() => router.push(localizePath(language, "/"))}
        retryLabel={t("common.tryAgain")}
        onRetry={retryLoading}
      />
    );
  }

  return (
    <PageShell>
      <PageHeader
        title={t("sadaqa.table.title")}
        subtitle={t("sadaqa.table.subtitle")}
      />

      <DataTable
        columns={columns}
        data={deceasedPersons}
        keyExtractor={(item) => item.id}
        actions={actions}
        emptyTitle={t("sadaqa.table.noSadaqat")}
        maxHeight="50vh"
        renderMobileCard={(item) => (
          <MobileRecordCard
            title={language === "ar" ? item.nameAr : item.nameEn}
            actions={
              <>
                <button
                  type="button"
                  onClick={() => handleNavigation(item.slug)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                >
                  <IconExternalLink className="h-4 w-4" />
                  {t("common.view")}
                </button>
                <div className="flex items-center gap-1">
                  {shareableUrls[item.slug] ? (
                    <ShareModal url={shareableUrls[item.slug]} />
                  ) : null}
                  {canDeleteDeceased(item.slug) ? (
                    <IconButton
                      label={t("common.edit")}
                      variant="primary"
                      size="sm"
                      onClick={() => setEditTarget(item)}
                    >
                      <IconPencil className="h-4 w-4" />
                    </IconButton>
                  ) : null}
                  {canDeleteDeceased(item.slug) ? (
                    <IconButton
                      label={t("common.delete")}
                      variant="destructive"
                      size="sm"
                      onClick={() => openDeleteModal(item)}
                    >
                      <IconTrash className="h-4 w-4" />
                    </IconButton>
                  ) : (
                    <IconButton
                      label={t("sadaqa.table.cannotDelete")}
                      variant="ghost"
                      size="sm"
                      disabled
                    >
                      <IconLock className="h-4 w-4" />
                    </IconButton>
                  )}
                </div>
              </>
            }
          />
        )}
      />

      <EditSadaqaModal
        person={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={(updated) => {
          addDeceasedPerson(updated);
          setEditTarget(null);
        }}
      />

      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        title={t("common.confirmDeletion")}
        description={
          deleteError ||
          (deleteTarget
            ? t("sadaqa.table.confirmDeletePage", { name: deleteTarget.name })
            : "")
        }
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        isProcessing={isDeleting}
        onConfirm={handleDelete}
        onClose={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
      />
    </PageShell>
  );
}
