"use client";

import { useEffect, useMemo, useState } from "react";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import WirdUnitDropdown from "@/components/khatmat/WirdUnitDropdown";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  WIRD_UNITS,
  estimateKhatmaDays,
  getEstimateParts,
  getWirdUnitLimit,
  isValidWirdAmount,
} from "@/lib/wird/wird";
import type { WirdUnit } from "@/types/khatma";

export interface KhatmaWirdValues {
  enabled: boolean;
  unit: WirdUnit;
  amount: number;
}

export interface KhatmaModalResult {
  nameAr: string;
  nameEn: string;
  wird: KhatmaWirdValues;
}

interface KhatmaNameModalProps {
  open: boolean;
  mode: "create" | "edit";
  defaultNameAr: string;
  defaultNameEn: string;
  initialNameAr?: string;
  initialNameEn?: string;
  initialWird?: KhatmaWirdValues | null;
  onClose: () => void;
  onConfirm: (result: KhatmaModalResult) => void;
}

const UNIT_LABEL_KEYS: Record<WirdUnit, string> = {
  page: "khatmat.wirdUnitPages",
  juz: "khatmat.wirdUnitJuz",
  hizb: "khatmat.wirdUnitHizb",
  rub: "khatmat.wirdUnitRub",
};

export function KhatmaNameModal({
  open,
  mode,
  defaultNameAr,
  defaultNameEn,
  initialNameAr,
  initialNameEn,
  initialWird,
  onClose,
  onConfirm,
}: KhatmaNameModalProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [step, setStep] = useState<1 | 2>(1);
  const [nameAr, setNameAr] = useState(initialNameAr ?? defaultNameAr);
  const [nameEn, setNameEn] = useState(initialNameEn ?? defaultNameEn);
  const [wirdEnabled, setWirdEnabled] = useState(true);
  const [unit, setUnit] = useState<WirdUnit>("rub");
  const [amountInput, setAmountInput] = useState("1");

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setNameAr(initialNameAr?.trim() || defaultNameAr);
    setNameEn(initialNameEn?.trim() || defaultNameEn);
    setWirdEnabled(
      initialWird ? initialWird.enabled : mode === "create",
    );
    setUnit(initialWird?.unit ?? "rub");
    setAmountInput(String(initialWird?.amount ?? 1));
  }, [
    open,
    initialNameAr,
    initialNameEn,
    initialWird?.enabled,
    initialWird?.unit,
    initialWird?.amount,
    defaultNameAr,
    defaultNameEn,
    mode,
  ]);

  const limit = getWirdUnitLimit(unit);
  const amount = Number(amountInput);
  const amountValid = isValidWirdAmount(unit, amount);

  const estimateText = useMemo(() => {
    if (!amountValid) return "";
    const totalDays = estimateKhatmaDays(unit, amount);
    if (!totalDays) return "";
    const parts = getEstimateParts(totalDays);
    const localeTag = language === "ar" ? "ar-EG" : "en-US";
    const formatUnitQuantity = (
      value: number,
      unitName: "year" | "month" | "day",
    ) =>
      new Intl.NumberFormat(localeTag, {
        style: "unit",
        unit: unitName,
        unitDisplay: "long",
      }).format(value);
    const segments: string[] = [];
    if (parts.years > 0) segments.push(formatUnitQuantity(parts.years, "year"));
    if (parts.months > 0) segments.push(formatUnitQuantity(parts.months, "month"));
    if (parts.days > 0 || segments.length === 0) {
      segments.push(formatUnitQuantity(parts.days, "day"));
    }
    return segments.join(language === "ar" ? " و " : " ");
  }, [amount, amountValid, language, unit]);

  const buildResult = (enabled: boolean): KhatmaModalResult => ({
    nameAr: nameAr.trim() || defaultNameAr,
    nameEn: nameEn.trim() || defaultNameEn,
    wird: {
      enabled,
      unit,
      amount: Number.isInteger(amount) && amount > 0 ? amount : 1,
    },
  });

  const handleStepOneConfirm = () => {
    if (!wirdEnabled) {
      onConfirm(buildResult(false));
      return;
    }
    setStep(2);
  };

  const handleStepTwoConfirm = () => {
    if (!amountValid) return;
    onConfirm(buildResult(true));
  };

  const title =
    step === 1
      ? t(mode === "create" ? "khatmat.startTitle" : "khatmat.editTitle")
      : t("khatmat.wirdTitle");
  const unitOptions = WIRD_UNITS.map((item) => ({
    value: item,
    label: t(UNIT_LABEL_KEYS[item]),
  }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      closeLabel={t("common.close")}
      title={title}
    >
      {step === 1 ? (
        <>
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

          <label className="surface-card mt-5 flex cursor-pointer items-center gap-3 p-4">
            <input
              type="checkbox"
              checked={wirdEnabled}
              onChange={(event) => setWirdEnabled(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-primary"
            />
            <span className="text-sm font-semibold text-foreground">
              {t("khatmat.enableWird")}
            </span>
          </label>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleStepOneConfirm}>
              {wirdEnabled
                ? t("khatmat.next")
                : t("khatmat.confirm")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-foreground">
                  {t("khatmat.wirdAmount")}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={limit}
                  step={1}
                  dir="ltr"
                  value={amountInput}
                  onChange={(event) => setAmountInput(event.target.value)}
                  className="h-12 w-full rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary"
                />
              </label>

              <div className="min-w-0">
                <span className="mb-1.5 block text-sm font-medium text-foreground">
                  {t("khatmat.wirdUnit")}
                </span>
                <WirdUnitDropdown
                  value={unit}
                  options={unitOptions}
                  onSelect={setUnit}
                />
              </div>
            </div>

            {!amountValid ? (
              <p className="text-xs font-medium text-destructive" role="alert">
                {t("khatmat.wirdInvalidAmount", { min: 1, max: limit })}
              </p>
            ) : (
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("khatmat.wirdEstimateLabel")}
                </p>
                <p className="mt-1 text-lg font-bold text-primary">
                  {estimateText}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              {t("khatmat.back")}
            </Button>
            <Button onClick={handleStepTwoConfirm} disabled={!amountValid}>
              {t(
                mode === "create"
                  ? "khatmat.startWithWird"
                  : "khatmat.saveChanges",
              )}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
