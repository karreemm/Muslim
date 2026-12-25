"use client";

import { useTranslation } from "@/hooks/general/useTranslation";
import { AppIcon } from "@/components/icons/AppIcon";
import { MuslimLogo } from "@/components/icons/MuslimLogo";
import LocalizedLink from "@/components/i18n/LocalizedLink";
import { IconArrowUp } from "@tabler/icons-react";
import { CircleDecoration, GeometricPattern } from "@/utils/decorations";

const footerLinkClass = "text-muted-foreground transition-colors hover:text-primary";

export default function Footer() {
  const { t } = useTranslation();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative w-full border-t border-border bg-card/50 backdrop-blur-sm overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <CircleDecoration className="top-0 left-1/4 w-96 h-96 bg-primary/5" />
        <CircleDecoration className="bottom-0 right-1/4 w-64 h-64 bg-accent/5" />
        <GeometricPattern
          variant="footer"
          className="text-primary w-64 h-64 -top-20 -left-20"
        />
        <GeometricPattern
          variant="footer"
          className="text-accent w-48 h-48 -bottom-10 -right-10 rotate-45"
        />
      </div>

      <div className="relative z-10 w-[92%] max-w-7xl mx-auto pt-12 pb-[calc(1.5rem+var(--bottom-nav-height))]">
        <div className="flex flex-col items-center text-center mb-8">
          <h2 className="mb-4 flex justify-center">
            <MuslimLogo size={44} />
          </h2>

          <div className="relative max-w-2xl">
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed px-8">
              {t("footer.description")}
            </p>
          </div>
        </div>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-border to-transparent mb-8" />

        <nav
          aria-label={t("footer.title")}
          className="mb-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium"
        >
          <LocalizedLink href="/about" className={footerLinkClass}>
            {t("footer.about")}
          </LocalizedLink>
          <LocalizedLink href="/sources" className={footerLinkClass}>
            {t("footer.sources")}
          </LocalizedLink>
          <LocalizedLink href="/privacy" className={footerLinkClass}>
            {t("footer.privacy")}
          </LocalizedLink>
          <a href="mailto:contact@muslim-app.com" className={footerLinkClass}>
            {t("footer.contact")}
          </a>
        </nav>

        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-sm text-muted-foreground order-2 md:order-1">
            {t("footer.copyright", { year: new Date().getFullYear() })}
          </p>

          <button
            onClick={scrollToTop}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 transition-all duration-300 hover:bg-primary hover:text-primary-foreground hover:scale-110 hover:shadow-lg hover:shadow-primary/25 ml-2 order-1 md:order-2"
            aria-label={t("footer.backToTop")}
          >
            <AppIcon icon={IconArrowUp} className="text-sm" />
          </button>
        </div>
      </div>
    </footer>
  );
}
