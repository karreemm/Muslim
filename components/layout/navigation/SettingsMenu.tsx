"use client";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { useTranslation } from "@/hooks/general/useTranslation";
import OfflineSettingsPanel from "./OfflineSettingsPanel";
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

export function DownloadsDialog({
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
      title={t("offline.tabDownloads")}
      closeLabel={t("common.close")}
      panelScroll={false}
    >
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1"
        data-settings-tab-scroll=""
      >
        <OfflineSettingsPanel />
      </div>
    </BottomSheet>
  );
}
