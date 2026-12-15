"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useUserProfile } from "@/context/general/UserProfileContext";
import { useTranslation } from "@/hooks/general/useTranslation";

export default function ProfileNamePrompt() {
  const { t } = useTranslation();
  const { needsPrompt, profile, setNames, skipPrompt } = useUserProfile();
  const [nameEn, setNameEn] = useState(profile.nameEn);
  const [nameAr, setNameAr] = useState(profile.nameAr);

  useEffect(() => {
    if (!needsPrompt) return;
    setNameEn(profile.nameEn);
    setNameAr(profile.nameAr);
  }, [needsPrompt, profile.nameEn, profile.nameAr]);

  const isValid = nameEn.trim() !== "" && nameAr.trim() !== "";

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    setNames({ nameEn, nameAr });
  };

  return (
    <Modal
      open={needsPrompt}
      onClose={skipPrompt}
      title={t("profile.promptTitle")}
      description={t("profile.promptDescription")}
      size="md"
      closeLabel={t("common.close")}
    >
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t("profile.nameEnLabel")}
          </span>
          <input
            value={nameEn}
            dir="ltr"
            maxLength={60}
            autoFocus
            onChange={(event) => setNameEn(event.target.value)}
            placeholder={t("profile.nameEnPlaceholder")}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-foreground">
            {t("profile.nameArLabel")}
          </span>
          <input
            value={nameAr}
            dir="rtl"
            maxLength={60}
            onChange={(event) => setNameAr(event.target.value)}
            placeholder={t("profile.nameArPlaceholder")}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
          />
        </label>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={skipPrompt}>
            {t("profile.skip")}
          </Button>
          <Button type="submit" disabled={!isValid}>
            {t("profile.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
