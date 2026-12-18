"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconArrowRight,
  IconHome,
} from "@tabler/icons-react";

export default function NotFound() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen w-full bg-background flex flex-col items-center justify-center relative overflow-hidden px-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-72 h-72 bg-primary/5 rounded-full blur-3xl animate-pulse" />
        <div
          className="absolute bottom-1/4 -right-20 w-96 h-96 bg-secondary/20 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        />
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "2s" }}
        />
      </div>
      <div
        className={`
          relative z-10 max-w-2xl w-full
          transition-all duration-700 ease-out
          ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}
        `}
      >
        <div className="bg-card/80 backdrop-blur-xl border border-border/50 rounded-3xl shadow-2xl p-8 md:p-12 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

          <div
            className={`
              relative mb-6
              transition-all duration-500 delay-200
              ${mounted ? "opacity-100 scale-100" : "opacity-0 scale-90"}
            `}
          >
            <div
              aria-hidden="true"
              className="text-6xl sm:text-7xl md:text-8xl font-black leading-none bg-gradient-to-b from-primary/20 to-primary/5 bg-clip-text text-transparent select-none"
            >
              {t("common.notFoundCode")}
            </div>
          </div>

          <h1
            className={`
              type-page mb-4
              transition-all duration-500 delay-300
              ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}
            `}
          >
            {t("common.notFoundTitle")}
          </h1>

          <p
            className={`
              text-muted-foreground text-base md:text-lg max-w-md mx-auto mb-8 leading-relaxed
              transition-all duration-500 delay-400
              ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}
            `}
          >
            {t("common.notFoundDescription")}
          </p>

          <div
            className={`
              flex items-center justify-center gap-2 text-sm text-muted-foreground mb-8
              transition-all duration-500 delay-500
              ${mounted ? "opacity-100" : "opacity-0"}
            `}
          >
            <IconAlertCircle className="w-4 h-4" />
            <span>{t("common.notFoundSuggestion")}</span>
          </div>

          <div
            className={`
              flex flex-col sm:flex-row items-center justify-center gap-4
              transition-all duration-500 delay-600
              ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}
            `}
          >
            <Link
              href={`/${language}`}
              className="group relative w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 bg-foreground text-background rounded-xl font-semibold overflow-hidden transition-all duration-300 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]"
            >
              <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <IconHome className="w-5 h-5 transition-transform group-hover:-translate-y-0.5" />
              <span>{t("common.backHome")}</span>
            </Link>

            <button
              onClick={() => window.history.back()}
              className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 bg-secondary/50 text-foreground border border-border rounded-xl font-semibold hover:bg-secondary transition-all duration-300 hover:border-primary/30"
            >
              {language === "en" ? (
                <IconArrowLeft className="w-5 h-5 transition-transform group-hover:-translate-x-1" />
              ) : (
                <IconArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              )}
              <span>{t("common.goBack")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
