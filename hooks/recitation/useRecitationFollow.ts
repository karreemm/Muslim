"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseRecitationFollowOptions {
  enabled: boolean;
  surah: number;
  currentAyah: number | null;
}

export function useRecitationFollow({
  enabled,
  surah,
  currentAyah,
}: UseRecitationFollowOptions) {
  const [follow, setFollow] = useState(true);
  const programmaticRef = useRef(false);
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToCurrent = useCallback(() => {
    if (!enabled || !currentAyah) return;
    const element = document.getElementById(`ayah-${currentAyah}-${surah}`);
    if (!element) return;

    programmaticRef.current = true;
    const rect = element.getBoundingClientRect();
    const top = Math.max(
      0,
      window.scrollY + rect.top - window.innerHeight * 0.35,
    );
    window.scrollTo({ top, behavior: "smooth" });

    if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    releaseTimerRef.current = setTimeout(() => {
      programmaticRef.current = false;
    }, 1200);
  }, [currentAyah, enabled, surah]);

  useEffect(() => {
    if (enabled && follow) scrollToCurrent();
  }, [enabled, follow, scrollToCurrent]);

  useEffect(() => {
    if (!enabled) {
      setFollow(true);
      return;
    }

    const pause = () => {
      if (programmaticRef.current) return;
      setFollow(false);
    };

    const pauseOnKey = (event: KeyboardEvent) => {
      if (
        ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(
          event.key,
        )
      ) {
        pause();
      }
    };

    window.addEventListener("wheel", pause, { passive: true });
    window.addEventListener("touchmove", pause, { passive: true });
    window.addEventListener("keydown", pauseOnKey, true);

    return () => {
      window.removeEventListener("wheel", pause);
      window.removeEventListener("touchmove", pause);
      window.removeEventListener("keydown", pauseOnKey, true);
    };
  }, [enabled]);

  useEffect(() => {
    return () => {
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    };
  }, []);

  const resume = useCallback(() => {
    setFollow(true);
    scrollToCurrent();
  }, [scrollToCurrent]);

  return { follow, resume, pause: () => setFollow(false) };
}
