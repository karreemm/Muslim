"use client";

import { useEffect, useState } from "react";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";

interface KhatmaNameModalProps {
  open: boolean;
  mode: "create" | "edit";
  defaultNameAr: string;
  defaultNameEn: string;
  initialNameAr?: string;
  initialNameEn?: string;
  onClose: () => void;
  onConfirm: (names: { nameAr: string; nameEn: string }) => void;
}

export function KhatmaNameModal({
  open,
  mode,
  defaultNameAr,
  defaultNameEn,
  initialNameAr,
  initialNameEn,
  onClose,
  onConfirm,
}: KhatmaNameModalProps) {
  const { t } = useTranslation();
  const [nameAr, setNameAr] = useState(initialNameAr ?? defaultNameAr);
  const [nameEn, setNameEn] = useState(initialNameEn ?? defaultNameEn);

  useEffect(() => {
    if (!open) return;
    setNameAr(initialNameAr?.trim() || defaultNameAr);
    setNameEn(initialNameEn?.trim() || defaultNameEn);
  }, [open, initialNameAr, initialNameEn, defaultNameAr, defaultNameEn]);

  const handleConfirm = () => {
    onConfirm({
      nameAr: nameAr.trim() || defaultNameAr,
      nameEn: nameEn.trim() || defaultNameEn,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      closeLabel={t("common.close")}
      title={t(mode === "create" ? "khatmat.startTitle" : "khatmat.editTitle")}
      description={t(
        mode === "create"
          ? "khatmat.startDescription"
          : "khatmat.editDescription",
      )}
    >
      {mode === "create" ? (
        <div className="mt-4 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <p>{t("khatmat.createHintAutoSave")}</p>
          <p>{t("khatmat.createHintSaveAyah")}</p>
        </div>
      ) : null}

      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t("khatmat.nameAr")}
          </span>
          <input
            value={nameAr}
            dir="rtl"
            maxLength={60}
            autoFocus
            onChange={(event) => setNameAr(event.target.value)}
            placeholder={defaultNameAr}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t("khatmat.nameEn")}
          </span>
          <input
            value={nameEn}
            dir="ltr"
            maxLength={60}
            onChange={(event) => setNameEn(event.target.value)}
            placeholder={defaultNameEn}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </label>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button onClick={handleConfirm}>
          {t(mode === "create" ? "khatmat.start" : "khatmat.saveName")}
        </Button>
      </div>
    </Modal>
  );
}
