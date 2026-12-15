"use client";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTranslation } from "@/hooks/general/useTranslation";
import { SettingsContent } from "./SettingsContent";

export function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("common.settings")}
      closeLabel={t("common.close")}
    >
      <SettingsContent open={open} onClose={onClose} />
    </BottomSheet>
  );
}
