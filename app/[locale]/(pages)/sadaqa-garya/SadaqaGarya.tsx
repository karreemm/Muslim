"use client";

import { useSadaqaGaryaForm } from "../../../../hooks/sadaqaGarya";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useState, useEffect } from "react";
import { useLanguage } from "@/context/general/LanguageContext";
import { localizePath } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import SadaqaNameFields from "./components/SadaqaNameFields";
import SadaqaMessageFields from "./components/SadaqaMessageFields";
import SadaqaSubmitSection from "./components/SadaqaSubmitSection";
import { useSadaqaGarya } from "../../../../context/features/SadaqatContext";
import HasUpdatesCard from "@/components/general/HasUpdatesCard";
import { PageShell } from "@/components/ui/PageShell";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";

export default function SadaqaGaryaPage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { hasDatabaseError, retryLoading } = useSadaqaGarya();

  const {
    nameEn,
    nameAr,
    messageEn,
    messageAr,
    indexable,
    isSubmitting,
    setNameEn,
    setNameAr,
    setMessageEn,
    setMessageAr,
    setIndexable,
    handleSubmit,
    validateForm,
  } = useSadaqaGaryaForm();

  const [showValidation, setShowValidation] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isValid = validateForm();

  useEffect(() => {
    if ((nameEn || nameAr) && !isValid) {
      setShowValidation(true);
    } else {
      setShowValidation(false);
    }
  }, [nameEn, nameAr, isValid]);

  const handleGoHome = () => {
    router.push(localizePath(language, "/"));
  };

  if (hasDatabaseError) {
    return (
      <HasUpdatesCard
        mounted={mounted}
        title={t("sadaqa.errors.saveTitle")}
        message={t("sadaqa.errors.saveMessage")}
        backToHomeLabel={t("common.backHome")}
        onBackToHome={handleGoHome}
        retryLabel={t("common.tryAgain")}
        onRetry={retryLoading}
      />
    );
  }

  return (
    <PageShell
      className="flex items-center justify-center"
      width="content"
      decorations={
        <>
          <div className="absolute -right-1/2 -top-1/2 h-full w-full rounded-full bg-primary/5 blur-3xl animate-pulse" />
          <div
            className="absolute -bottom-1/2 -left-1/2 h-full w-full rounded-full bg-secondary/30 blur-3xl animate-pulse"
            style={{ animationDelay: "1s" }}
          />
        </>
      }
    >
      <div
        className={`
          relative z-10 w-full
          transition-all duration-700 ease-out
          ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}
        `}
      >
        <div className="rounded-2xl border border-border/70 bg-card/80 backdrop-blur-sm p-6 shadow-2xl lg:p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50" />

          <RouteQuote quote={ROUTE_QUOTES.sadaqa} className="mb-6 mt-0" />

          <div className="mb-8 space-y-3 text-center">
            <h1 className="type-page bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              {t("sadaqa.form.title")}
            </h1>
            <p className="type-meta">{t("sadaqa.form.subtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8 pt-8">
            <SadaqaNameFields
              mounted={mounted}
              nameEn={nameEn}
              nameAr={nameAr}
              onNameEnChange={setNameEn}
              onNameArChange={setNameAr}
              nameEnLabel={t("sadaqa.form.nameEnLabel")}
              nameArLabel={t("sadaqa.form.nameArLabel")}
            />

            <SadaqaMessageFields
              mounted={mounted}
              messageEn={messageEn}
              messageAr={messageAr}
              onMessageEnChange={setMessageEn}
              onMessageArChange={setMessageAr}
              messageEnLabel={t("sadaqa.form.messageEnLabel")}
              messageArLabel={t("sadaqa.form.messageArLabel")}
            />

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

            <SadaqaSubmitSection
              mounted={mounted}
              isValid={isValid}
              isSubmitting={isSubmitting}
              showValidation={showValidation}
              language={language}
              processingText={t("sadaqa.form.processing")}
              generateText={t("sadaqa.form.generate")}
            />
          </form>
        </div>
      </div>
    </PageShell>
  );
}
