"use client";

import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import type { FormattedDates } from "@/hooks/prayerTimes";

import HeroSection from "./components/HeroSection";
import DailySection from "./components/DailySection";
import FeaturesSection from "./components/FeaturesSection";
import ToolsSection from "./components/ToolsSection";
import InstallFlowSection from "./components/InstallFlowSection";
import { PageShell } from "@/components/ui/PageShell";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";

interface HomeSectionProps {
  initialDate: string;
  initialFormattedDates: FormattedDates;
}

export default function Header({
  initialDate,
  initialFormattedDates,
}: HomeSectionProps) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isEnglish = language === "en";
  const arrowIcon = isEnglish ? IconArrowRight : IconArrowLeft;

  return (
    <PageShell containerClassName="page-stack">
      <HeroSection
        t={t}
        arrowIcon={arrowIcon}
        initialDate={initialDate}
        initialFormattedDates={initialFormattedDates}
      />
      <DailySection initialDate={initialDate} />
      <FeaturesSection t={t} arrowIcon={arrowIcon} isEnglish={isEnglish} />
      <ToolsSection t={t} />
      <InstallFlowSection t={t} />
    </PageShell>
  );
}
