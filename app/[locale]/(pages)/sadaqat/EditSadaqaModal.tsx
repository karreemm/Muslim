"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/hooks/general/useTranslation";
import { readLocalDeleteTokens } from "@/lib/sadaqaGarya/localDeleteTokens";
import type { DeceasedPerson } from "@/types/sadaqa";
import { IconLoader2 } from "@tabler/icons-react";

interface EditSadaqaModalProps {
  person: DeceasedPerson | null;
  onClose: () => void;
  onSaved: (person: DeceasedPerson) => void;
}

export default function EditSadaqaModal({
  person,
  onClose,
  onSaved,
}: EditSadaqaModalProps) {
  const { t } = useTranslation();
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [messageEn, setMessageEn] = useState("");
  const [messageAr, setMessageAr] = useState("");
  const [indexable, setIndexable] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!person) return;
    setNameEn(person.nameEn);
    setNameAr(person.nameAr);
    setMessageEn(person.messageEn);
    setMessageAr(person.messageAr);
    setIndexable(person.indexable === true);
    setError("");
    setIsSaving(false);
  }, [person]);

  const isValid = nameEn.trim() !== "" && nameAr.trim() !== "";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!person || !isValid || isSaving) return;

    setIsSaving(true);
    setError("");

    try {
      const deleteToken = readLocalDeleteTokens()[person.slug] || "";
      const response = await fetch(
        `/api/sadaqa-garya/${encodeURIComponent(person.slug)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(deleteToken ? { "x-sadaqa-delete-token": deleteToken } : {}),
          },
          body: JSON.stringify({
            nameEn,
            nameAr,
            messageEn,
            messageAr,
            indexable,
          }),
        },
      );

      const payload = (await response.json().catch(() => ({}))) as {
        deceased?: DeceasedPerson;
        error?: string;
      };

      if (!response.ok || !payload.deceased) {
        setError(
          response.status === 401
            ? t("sadaqa.edit.onlyOwn")
            : payload.error || t("sadaqa.edit.failed"),
        );
        return;
      }

      onSaved(payload.deceased);
      onClose();
    } catch (err) {
      console.error("Error updating Sadaqa page:", err);
      setError(t("sadaqa.edit.failed"));
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <Modal
      open={Boolean(person)}
      onClose={isSaving ? () => {} : onClose}
      title={t("sadaqa.edit.title")}
      description={t("sadaqa.edit.description")}
      size="lg"
      showCloseButton={!isSaving}
      closeLabel={t("common.close")}
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-semibold text-foreground">
              {t("sadaqa.form.nameEnLabel")}
            </span>
            <input
              type="text"
              value={nameEn}
              onChange={(event) => setNameEn(event.target.value)}
              className={inputClass}
              placeholder={t("sadaqa.form.namePlaceholder")}
              required
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-semibold text-foreground">
              {t("sadaqa.form.nameArLabel")}
            </span>
            <input
              type="text"
              value={nameAr}
              onChange={(event) => setNameAr(event.target.value)}
              className={inputClass}
              placeholder={t("sadaqa.form.namePlaceholder")}
              dir="rtl"
              required
            />
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-sm font-semibold text-foreground">
            {t("sadaqa.form.messageEnLabel")}
          </span>
          <textarea
            value={messageEn}
            onChange={(event) => setMessageEn(event.target.value)}
            rows={3}
            className={inputClass}
            placeholder={t("sadaqa.form.messagePlaceholder")}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-semibold text-foreground">
            {t("sadaqa.form.messageArLabel")}
          </span>
          <textarea
            value={messageAr}
            onChange={(event) => setMessageAr(event.target.value)}
            rows={3}
            className={inputClass}
            placeholder={t("sadaqa.form.messagePlaceholder")}
            dir="rtl"
          />
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4">
          <input
            type="checkbox"
            checked={indexable}
            onChange={(event) => setIndexable(event.target.checked)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span className="space-y-1">
            <span className="block text-sm font-semibold text-foreground">
              {t("sadaqa.form.indexableLabel")}
            </span>
            <span className="block text-xs leading-relaxed text-muted-foreground">
              {t("sadaqa.form.indexableHint")}
            </span>
          </span>
        </label>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={!isValid || isSaving}>
            {isSaving ? (
              <>
                <IconLoader2 className="h-4 w-4 animate-spin" />
                {t("sadaqa.edit.saving")}
              </>
            ) : (
              t("sadaqa.edit.submit")
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
