"use client";

import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";

import BackgroundDecorations from "./components/BackgroundDecorations";
import HeroSection from "./components/HeroSection";
import FeaturesSection from "./components/FeaturesSection";
import ToolsSection from "./components/ToolsSection";
import InstallFlowSection from "./components/InstallFlowSection";
import CtaSection from "./components/CtaSection";
import { PageShell } from "@/components/ui/PageShell";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";

export default function Header() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const isEnglish = language === "en";
  const arrowIcon = isEnglish ? IconArrowRight : IconArrowLeft;

  return (
    <PageShell containerClassName="page-stack" decorations={<BackgroundDecorations />}>
      <HeroSection t={t} arrowIcon={arrowIcon} />
      <FeaturesSection t={t} arrowIcon={arrowIcon} isEnglish={isEnglish} />
      <ToolsSection t={t} />
      <InstallFlowSection t={t} />
      <CtaSection t={t} arrowIcon={arrowIcon} />
    </PageShell>
  );
}
