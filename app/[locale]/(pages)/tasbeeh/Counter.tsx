"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";

import { useLanguage } from "../../../../context/general/LanguageContext";
import { useTasbeeh } from "../../../../context/features/TasbeehContext";
import { toArabicNumber, toEnglishNumber } from "../../../../utils/helpers";
import GoalCelebration from "./GoalCelebration";
import { useTranslation } from "@/hooks/general/useTranslation";
import { PageShell } from "@/components/ui/PageShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { RouteQuote } from "@/components/ui/RouteQuote";
import { ROUTE_QUOTES } from "@/constants/routeQuotes";
import { IconRotateClockwise } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import TasbeehSebha from "./TasbeehSebha";
import { trackEvent } from "@/lib/analytics/client";

const Counter = () => {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    count,
    goal,
    inputValue,
    incrementCount,
    decrementCount,
    setGoalAndResetCount,
    setInputValue,
    resetAll,
  } = useTasbeeh();

  const [showCelebration, setShowCelebration] = useState(false);
  const [progress, setProgress] = useState(0);
  const goalTrackedRef = useRef(false);

  useEffect(() => {
    const percentage = goal > 0 ? Math.min((count / goal) * 100, 100) : 0;
    setProgress(percentage);
  }, [count, goal]);

  const handleUp = useCallback(() => {
    if (count >= 999999) return;
    incrementCount();
  }, [count, incrementCount]);

  const handleDown = useCallback(() => {
    if (count === 0) return;
    decrementCount();
  }, [count, decrementCount]);

  useEffect(() => {
    if (count === goal && goal !== 0 && goal > 0) {
      setShowCelebration(true);
      if (!goalTrackedRef.current) {
        goalTrackedRef.current = true;
        trackEvent("tasbeeh_goal_reached", { goal });
      }
    } else if (count < goal) {
      goalTrackedRef.current = false;
    }
  }, [count, goal]);

  const handleCelebrationClose = () => {
    setShowCelebration(false);
    resetAll();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    const num = parseInt(toEnglishNumber(val)) || 0;
    if (num >= 0 && num <= 999999) {
      setGoalAndResetCount(num);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "Enter") {
        e.preventDefault();
        handleUp();
      } else if (e.code === "ArrowDown" || e.code === "Backspace") {
        e.preventDefault();
        handleDown();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        resetAll();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUp, handleDown, resetAll]);

  return (
    <PageShell className="flex flex-col items-center">
      <GoalCelebration
        show={showCelebration}
        message={t("tasbeeh.sucess")}
        onClose={handleCelebrationClose}
      />

      <PageHeader
        title={t("tasbeeh.title")}
        subtitle={t("tasbeeh.subtitle")}
        quote={<RouteQuote quote={ROUTE_QUOTES.tasbeeh} />}
      />

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="bg-card/50 backdrop-blur-sm border border-border rounded-2xl p-6 shadow-lg">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <input
                className="w-full p-4 bg-background border-2 border-border rounded-xl focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 placeholder:text-muted-foreground text-center font-semibold text-sm md:text-base transition-all"
                name="goal"
                id="goal"
                value={inputValue}
                placeholder={t("tasbeeh.placeholder")}
                onChange={handleChange}
                type="number"
                min="0"
                max="999999"
              />
            </div>
            <button
              onClick={resetAll}
              className="shrink-0 px-5 py-4 font-semibold bg-muted hover:bg-muted/80 text-foreground rounded-xl transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center gap-2 border border-border"
              title={t("common.reset")}
              aria-label={t("common.reset")}
            >
              <AppIcon icon={IconRotateClockwise} className="text-lg" />
            </button>
          </div>
        </div>

        {goal > 0 && (
          <div className="bg-card/50 backdrop-blur-sm border border-border rounded-2xl p-6 shadow-lg">
            <div className="flex justify-between items-center mb-4">
              <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                {t("tasbeeh.progress")}
              </span>
              <span className="type-metric text-primary">
                {Math.round(progress)}%
              </span>
            </div>

            <div className="w-full h-4 bg-muted rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-gradient-to-r from-primary via-primary/50 to-primary rounded-full transition-all duration-500 ease-out relative"
                style={{ width: `${progress}%` }}
              >
                {progress > 0 && (
                  <div className="absolute inset-0 bg-white/20 animate-pulse" />
                )}
              </div>
            </div>
          </div>
        )}

        <div className="relative">
          <div
            className={`absolute -inset-2 sm:-inset-4 bg-gradient-to-r from-primary via-primary/50 to-primary rounded-[3rem] blur-2xl opacity-20 transition-opacity duration-500 ${count > 0 ? "opacity-30" : "opacity-0"}`}
          />

          <div className="relative w-full bg-card/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-border/50 p-4 sm:p-6 lg:p-8">
            <TasbeehSebha
              count={count}
              displayCount={language === "ar" ? toArabicNumber(count) : `${count}`}
              onIncrement={handleUp}
              onDecrement={handleDown}
              ariaLabel={t("tasbeeh.increment")}
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
};

export default Counter;
