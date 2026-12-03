"use client";

import { Button } from "@/components/ui/Button";
import { IconHome, IconRefresh } from "@tabler/icons-react";

interface HasUpdatesCardProps {
  mounted: boolean;
  title: string;
  message: string;
  backToHomeLabel: string;
  onBackToHome: () => void;
  retryLabel?: string;
  onRetry?: () => void;
}

export default function HasUpdatesCard({
  mounted,
  title,
  message,
  backToHomeLabel,
  onBackToHome,
  retryLabel,
  onRetry,
}: HasUpdatesCardProps) {
  return (
    <div className="min-h-screen bg-background pb-[calc(4rem+var(--bottom-nav-height))] pt-8 text-foreground lg:pt-12 flex items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-primary/5 rounded-full blur-3xl animate-pulse" />
        <div
          className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-secondary/30 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        />
      </div>

      <div
        className={`
          mx-auto w-[92%] max-w-2xl relative z-10
          transition-all duration-700 ease-out
          ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}
        `}
      >
        <div className="surface-card p-8 shadow-2xl relative overflow-hidden text-center">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50" />

          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <IconRefresh
              className="w-10 h-10 text-primary animate-spin"
              style={{ animationDuration: "3s" }}
            />
          </div>

          <h1 className="type-page bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent mb-4">
            {title}
          </h1>

          <p className="text-muted-foreground text-lg mb-8 max-w-md mx-auto">{message}</p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            {onRetry && retryLabel ? (
              <Button variant="primary" onClick={onRetry}>
                <IconRefresh className="w-5 h-5" />
                {retryLabel}
              </Button>
            ) : null}

            <Button variant="secondary" onClick={onBackToHome}>
              <IconHome className="w-5 h-5" />
              {backToHomeLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
