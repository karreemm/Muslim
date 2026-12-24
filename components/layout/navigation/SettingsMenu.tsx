"use client";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  SettingsContent,
  type SettingsTab,
} from "./SettingsContent";

export function SettingsDialog({
  open,
  onClose,
  initialTab,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
}) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("common.settings")}
      closeLabel={t("common.close")}
      panelScroll={false}
    >
      <SettingsContent
        open={open}
        onClose={onClose}
        initialTab={initialTab}
      />
    </BottomSheet>
  );
}
