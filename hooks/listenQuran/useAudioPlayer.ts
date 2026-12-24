import { useEffect, useState, useRef } from "react";
import { Surah } from "@/lib/services/listenQuran/GetSurah";
import { preferSmallerAyahAudio } from "@/lib/services/listenQuran/audioSource";
import { RepeatConfig } from "@/components/general/audio-player/types";
import { formatDuration } from "@/lib/formatDuration";

interface AyahDurationEntry {
  ayahDurations: number[];
}

type AudioDurationsSummary = Record<string, AyahDurationEntry>;

const audioDurationsPromises = new Map<string, Promise<AudioDurationsSummary | null>>();

function loadAudioDurations(reciterId: string): Promise<AudioDurationsSummary | null> {
  const cached = audioDurationsPromises.get(reciterId);
  if (cached) return cached;

  const request = fetch(
    `/data/listenQuran/durations/everyayah/${encodeURIComponent(reciterId)}.json`,
  )
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Audio durations request failed: ${response.status}`);
      }
      return response.json() as Promise<AudioDurationsSummary>;
    })
    .catch(() => {
      audioDurationsPromises.delete(reciterId);
      return null;
    });

  audioDurationsPromises.set(reciterId, request);
  return request;
}

export interface UseAudioPlayerOptions {
  stopAfterAyahIndex?: number | null;
  repeatConfig?: RepeatConfig | null;
  isRepeatModeActive?: boolean;
  onStopRepeat?: () => void;
  playbackRate?: number;
}

export function useAudioPlayer(
  surah: Surah | null,
  reciterId: string,
  surahNumber: number,
  options: UseAudioPlayerOptions = {},
) {
  const {
    stopAfterAyahIndex = null,
    repeatConfig = null,
    isRepeatModeActive = false,
    onStopRepeat = () => {},
    playbackRate = 1,
  } = options;

  const [currentAyahIndex, setCurrentAyahIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [shouldAutoPlay, setShouldAutoPlay] = useState<boolean>(true);
  const [userInteracted, setUserInteracted] = useState<boolean>(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [ayahDurations, setAyahDurations] = useState<number[]>([]);
  const [cumulativeDurations, setCumulativeDurations] = useState<number[]>([]);
  const [currentAyahElapsedTime, setCurrentAyahElapsedTime] = useState<number>(0);
  const [currentAyahTotalDuration, setCurrentAyahTotalDuration] = useState<number>(0);
  const [playRequestCounter, setPlayRequestCounter] = useState<number>(0);
  const [currentRepeatCount, setCurrentRepeatCount] = useState<number>(0);
  const [audioDurationsSummary, setAudioDurationsSummary] =
    useState<AudioDurationsSummary | null>(null);

  const audioPlayer = useRef<HTMLAudioElement>(null);
  const nextAudioPlayer = useRef<HTMLAudioElement>(null);
  const [isUsingPrimary, setIsUsingPrimary] = useState<boolean>(true);
  const transitionTriggeredRef = useRef<boolean>(false);
  const isTransitioningRef = useRef<boolean>(false);
  const seekingRef = useRef<boolean>(false);
  const startingPlaybackRef = useRef<boolean>(false);
  const sliderValueRef = useRef<number>(0);
  // `Listen to Surah` and other player entry points request playback on mount;
  // keep that initial intent so the first `canplay` starts the audio. A manual
  // pause before load still clears the intent and suppresses autoplay.
  const playIntentRef = useRef<boolean>(true);

  const currentRepeatCountRef = useRef<number>(0);
  const repeatConfigRef = useRef<RepeatConfig | null>(repeatConfig);
  const repeatActiveRef = useRef<boolean>(isRepeatModeActive);
  const stopRepeatRef = useRef<typeof onStopRepeat>(onStopRepeat);
  const playAyahRef = useRef<(i: number) => void>(() => {});
  const playbackRateRef = useRef<number>(playbackRate);
  repeatConfigRef.current = repeatConfig;
  repeatActiveRef.current = isRepeatModeActive;
  stopRepeatRef.current = onStopRepeat;
  playbackRateRef.current = playbackRate;

  /**
   * Browsers reject a pending play() with AbortError when something pauses the
   * element during a seek transition. Retry once if the user still wants
   * playback; otherwise the seek silently ends with no audio.
   */
  const playSafely = (
    player: HTMLAudioElement | null,
    onSuccess: () => void,
    onError?: (error: unknown) => void,
  ) => {
    if (!player) return;

    const attempt = (mayRetry: boolean) => {
      if (!playIntentRef.current) return;
      player
        .play()
        .then(onSuccess)
        .catch((error: unknown) => {
          const name =
            error instanceof DOMException
              ? error.name
              : typeof error === "object" && error !== null && "name" in error
                ? String((error as { name?: unknown }).name)
                : "";

          if (mayRetry && name === "AbortError" && playIntentRef.current) {
            window.setTimeout(() => attempt(false), 80);
            return;
          }
          if (name !== "AbortError") onError?.(error);
        });
    };

    attempt(true);
  };

  useEffect(() => {
    const handleUserInteraction = () => {
      setUserInteracted(true);
      console.log("User interaction detected, autoplay enabled");
    };

    document.addEventListener("click", handleUserInteraction, { once: true });
    document.addEventListener("touchstart", handleUserInteraction, {
      once: true,
    });

    return () => {
      setIsPlaying(false);
      document.removeEventListener("click", handleUserInteraction);
      document.removeEventListener("touchstart", handleUserInteraction);
    };
  }, []);

  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const lastConfigRef = useRef<RepeatConfig | null>(repeatConfig);
  useEffect(() => {
    if (!isRepeatModeActive) {
      currentRepeatCountRef.current = 0;
      setCurrentRepeatCount(0);
    }
  }, [isRepeatModeActive]);

  useEffect(() => {
    if (lastConfigRef.current !== repeatConfig) {
      lastConfigRef.current = repeatConfig;
      currentRepeatCountRef.current = 0;
      setCurrentRepeatCount(0);
    }
  }, [repeatConfig]);

  useEffect(() => {
    if (audioPlayer.current) audioPlayer.current.playbackRate = playbackRate;
    if (nextAudioPlayer.current) nextAudioPlayer.current.playbackRate = playbackRate;
  }, [playbackRate]);

  const prevSurahNumberRef = useRef<number | undefined>(undefined);
  const prevReciterIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (surah) {
      if (prevSurahNumberRef.current !== surahNumber) {
        console.log("Surah changed, resetting state");
        setCurrentAyahIndex(0);
        setShouldAutoPlay(true);
        setIsPlaying(false);
        setIsUsingPrimary(true);
        setCurrentTime(0);
        setDuration(0);
        setAyahDurations([]);
        setCumulativeDurations([]);
        transitionTriggeredRef.current = false;
        isTransitioningRef.current = false;
        seekingRef.current = false;

        if (audioPlayer.current) {
          audioPlayer.current.pause();
          audioPlayer.current.currentTime = 0;
          audioPlayer.current.src = "";
        }
        if (nextAudioPlayer.current) {
          nextAudioPlayer.current.pause();
          nextAudioPlayer.current.currentTime = 0;
          nextAudioPlayer.current.src = "";
        }
      } else if (prevReciterIdRef.current !== reciterId) {
        console.log("Reciter changed, keeping current ayah position");
        setCurrentTime(0);
        setCurrentAyahElapsedTime(0);
        setCurrentAyahTotalDuration(0);
        setDuration(0);
        setShouldAutoPlay(isPlayingRef.current);
        setIsPlaying(false);
        setIsUsingPrimary(true);
        transitionTriggeredRef.current = false;
        isTransitioningRef.current = false;
        seekingRef.current = false;

        if (audioPlayer.current) {
          audioPlayer.current.pause();
          audioPlayer.current.currentTime = 0;
          audioPlayer.current.src = "";
        }
        if (nextAudioPlayer.current) {
          nextAudioPlayer.current.pause();
          nextAudioPlayer.current.currentTime = 0;
          nextAudioPlayer.current.src = "";
        }
      }
      prevSurahNumberRef.current = surahNumber;
      prevReciterIdRef.current = reciterId;
    }
  }, [surah, surahNumber, reciterId]);

  useEffect(() => {
    if (!reciterId) return;

    let cancelled = false;
    setAudioDurationsSummary(null);

    loadAudioDurations(reciterId).then((data) => {
      if (!cancelled) {
        setAudioDurationsSummary(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [reciterId]);

  useEffect(() => {
    if (!surah || !surah.ayahs || !reciterId || !surahNumber) return;

    if (!audioDurationsSummary) {
      setAyahDurations([]);
      setCumulativeDurations([]);
      setDuration(0);
      return;
    }

    const surahData = audioDurationsSummary[surahNumber.toString()];
    if (!surahData) {
      setAyahDurations([]);
      setCumulativeDurations([]);
      setDuration(0);
      return;
    }

    const durations = surahData.ayahDurations || [];
    setAyahDurations(durations);

    const cumulative: number[] = [];
    let sum = 0;
    for (const dur of durations) {
      cumulative.push(sum);
      sum += dur;
    }
    setCumulativeDurations(cumulative);
    setDuration(sum);
  }, [surah, reciterId, surahNumber, audioDurationsSummary]);

  useEffect(() => {
    if (surah && nextAudioPlayer.current && currentAyahIndex < surah.ayahs.length - 1) {
      const nextAyah = surah.ayahs[currentAyahIndex + 1];
      const inactivePlayer = isUsingPrimary
        ? nextAudioPlayer.current
        : audioPlayer.current;
      const nextUrl = preferSmallerAyahAudio(nextAyah.audio, reciterId);

      if (inactivePlayer) {
        inactivePlayer.src = nextUrl;
        inactivePlayer.load();
      }
      console.log(`Preloaded ayah ${currentAyahIndex + 2}`);
    }
  }, [surah, currentAyahIndex, isUsingPrimary]);

  useEffect(() => {
    if (
      surah &&
      audioPlayer.current &&
      nextAudioPlayer.current &&
      currentAyahIndex < surah.ayahs.length
    ) {
      const currentAyah = surah.ayahs[currentAyahIndex];
      const activePlayer = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;
      const currentUrl = preferSmallerAyahAudio(currentAyah.audio, reciterId);

      transitionTriggeredRef.current = false;

      if (
        (activePlayer.src !== currentUrl || activePlayer.error) &&
        !seekingRef.current
      ) {
        activePlayer.src = currentUrl;
        activePlayer.load();
      }

      const handleMediaError = () => {
        if (activePlayer.src !== currentAyah.audio) {
          activePlayer.src = currentAyah.audio;
          activePlayer.load();
        }
      };

      const handleCanPlay = () => {
        console.log(
          "Audio can play, shouldAutoPlay:",
          shouldAutoPlay,
          "userInteracted:",
          userInteracted,
        );
        activePlayer.playbackRate = playbackRateRef.current;
        if (shouldAutoPlay && !seekingRef.current) {
          playSafely(
            activePlayer,
            () => {
              console.log("Audio started playing successfully");
              startingPlaybackRef.current = false;
              setIsBuffering(false);
              setIsPlaying(true);
              setUserInteracted(true);
            },
            (error) => {
              console.warn("Auto-play blocked by browser:", error);
              setIsPlaying(false);
            },
          );
        }
      };

      const handlePlay = () => {
        console.log("Audio play event fired");
        if (!isTransitioningRef.current) {
          setIsPlaying(true);
        }
      };

      const handlePause = () => {
        console.log(
          "Audio pause event fired, isTransitioning:",
          isTransitioningRef.current,
        );
        if (!isTransitioningRef.current && !seekingRef.current) {
          setIsPlaying(false);
        }
      };

      const advanceToNextAyah = () => {
        isTransitioningRef.current = true;
        const inactivePlayer = isUsingPrimary
          ? nextAudioPlayer.current
          : audioPlayer.current;
        const active = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;

        if (inactivePlayer && inactivePlayer.readyState >= 2) {
          playIntentRef.current = true;
          playSafely(
            inactivePlayer,
            () => {
              console.log("Next ayah started seamlessly");
              startingPlaybackRef.current = false;
              setIsBuffering(false);
              setCurrentAyahIndex(currentAyahIndex + 1);
              setIsUsingPrimary(!isUsingPrimary);

              setTimeout(() => {
                if (active) {
                  active.pause();
                  active.currentTime = 0;
                }
                isTransitioningRef.current = false;
              }, 100);
            },
            (error) => {
              console.error("Error starting next ayah:", error);
              isTransitioningRef.current = false;
            },
          );
        } else {
          isTransitioningRef.current = false;
          if (currentAyahIndex < surah.ayahs.length - 1) {
            setCurrentAyahIndex(currentAyahIndex + 1);
            setIsUsingPrimary(!isUsingPrimary);
          }
        }
      };

      const replayCurrentAyah = () => {
        const active = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;
        if (!active) {
          transitionTriggeredRef.current = false;
          return;
        }
        seekingRef.current = true;
        playIntentRef.current = true;
        try {
          active.currentTime = 0;
        } catch {}
        playSafely(
          active,
          () => {
            startingPlaybackRef.current = false;
            setIsBuffering(false);
            seekingRef.current = false;
            transitionTriggeredRef.current = false;
          },
          () => {
            startingPlaybackRef.current = false;
            setIsBuffering(false);
            seekingRef.current = false;
            transitionTriggeredRef.current = false;
          },
        );
      };

      const handleAyahComplete = () => {
        if (transitionTriggeredRef.current || seekingRef.current) return;
        transitionTriggeredRef.current = true;

        if (repeatActiveRef.current && repeatConfigRef.current) {
          const cfg = repeatConfigRef.current;
          const endIndex = cfg.endAyah - 1;
          const repeats = cfg.repeatsPerAyah === Infinity ? Infinity : cfg.repeatsPerAyah;

          if (currentRepeatCountRef.current < repeats - 1) {
            currentRepeatCountRef.current = currentRepeatCountRef.current + 1;
            setCurrentRepeatCount(currentRepeatCountRef.current);
            replayCurrentAyah();
            return;
          }

          currentRepeatCountRef.current = 0;
          setCurrentRepeatCount(0);

          if (currentAyahIndex < endIndex) {
            advanceToNextAyah();
            return;
          }

          if (cfg.onRangeComplete === "loop") {
            const startIndex = cfg.startAyah - 1;
            if (startIndex === currentAyahIndex) {
              replayCurrentAyah();
            } else {
              playAyahRef.current(startIndex);
            }
            return;
          }
          pause();
          setShouldAutoPlay(false);
          setIsBuffering(false);
          stopRepeatRef.current();
          return;
        }

        const shouldStopAfter =
          stopAfterAyahIndex !== null && stopAfterAyahIndex === currentAyahIndex;
        if (shouldStopAfter) {
          playIntentRef.current = false;
          startingPlaybackRef.current = false;
          setShouldAutoPlay(false);
          setIsPlaying(false);
          setIsBuffering(false);
          return;
        }

        if (currentAyahIndex < surah.ayahs.length - 1) {
          advanceToNextAyah();
        } else {
          playIntentRef.current = false;
          startingPlaybackRef.current = false;
          setShouldAutoPlay(false);
          setIsPlaying(false);
          setIsBuffering(false);
        }
      };

      const handleTimeUpdate = () => {
        if (!isDragging && cumulativeDurations.length > 0 && !seekingRef.current) {
          const absoluteTime =
            cumulativeDurations[currentAyahIndex] + activePlayer.currentTime;
          setCurrentTime(absoluteTime);
          setCurrentAyahElapsedTime(activePlayer.currentTime);
          setCurrentAyahTotalDuration(
            activePlayer.duration || ayahDurations[currentAyahIndex] || 1,
          );
        }

        const timeLeft = activePlayer.duration - activePlayer.currentTime;
        // Only transition early when another ayah follows. On the last ayah,
        // wait for the real ended event so playback never stops short.
        if (
          Number.isFinite(activePlayer.duration) &&
          activePlayer.duration > 0 &&
          surah &&
          currentAyahIndex < surah.ayahs.length - 1 &&
          timeLeft <= 0.3 &&
          !transitionTriggeredRef.current &&
          !seekingRef.current
        ) {
          handleAyahComplete();
        }
      };

      const handleEnded = () => {
        console.log("Audio ended event fired");
        if (!transitionTriggeredRef.current && !seekingRef.current) {
          handleAyahComplete();
        }
      };

      activePlayer.removeEventListener("canplay", handleCanPlay);
      activePlayer.removeEventListener("play", handlePlay);
      activePlayer.removeEventListener("pause", handlePause);
      activePlayer.removeEventListener("timeupdate", handleTimeUpdate);
      activePlayer.removeEventListener("ended", handleEnded);
      activePlayer.removeEventListener("error", handleMediaError);

      activePlayer.addEventListener("canplay", handleCanPlay);
      activePlayer.addEventListener("play", handlePlay);
      activePlayer.addEventListener("pause", handlePause);
      activePlayer.addEventListener("timeupdate", handleTimeUpdate);
      activePlayer.addEventListener("ended", handleEnded);
      activePlayer.addEventListener("error", handleMediaError);

      return () => {
        activePlayer.removeEventListener("canplay", handleCanPlay);
        activePlayer.removeEventListener("play", handlePlay);
        activePlayer.removeEventListener("pause", handlePause);
        activePlayer.removeEventListener("timeupdate", handleTimeUpdate);
        activePlayer.removeEventListener("ended", handleEnded);
        activePlayer.removeEventListener("error", handleMediaError);
      };
    }
  }, [
    surah,
    currentAyahIndex,
    shouldAutoPlay,
    isUsingPrimary,
    isDragging,
    cumulativeDurations,
    playRequestCounter,
    stopAfterAyahIndex,
  ]);

  const [isBuffering, setIsBuffering] = useState<boolean>(false);

  useEffect(() => {
    const handleBufferingStart = () => {
      if (seekingRef.current || !isPlayingRef.current) {
        setIsBuffering(true);
      }
    };
    const handleBufferingEnd = (event: Event) => {
      const player = event.currentTarget as HTMLAudioElement | null;
      const active = isUsingPrimary
        ? audioPlayer.current
        : nextAudioPlayer.current;
      // Ignore the preloaded sibling and keep the spinner up until the
      // seek/start actually reaches the playing state.
      if (player && active && player !== active) return;
      if (seekingRef.current || startingPlaybackRef.current) return;
      setIsBuffering(false);
    };

    if (audioPlayer.current) {
      audioPlayer.current.addEventListener("waiting", handleBufferingStart);
      audioPlayer.current.addEventListener("loadstart", handleBufferingStart);
      audioPlayer.current.addEventListener("canplay", handleBufferingEnd);
      audioPlayer.current.addEventListener("playing", handleBufferingEnd);
    }
    if (nextAudioPlayer.current) {
      nextAudioPlayer.current.addEventListener("waiting", handleBufferingStart);
      nextAudioPlayer.current.addEventListener("loadstart", handleBufferingStart);
      nextAudioPlayer.current.addEventListener("canplay", handleBufferingEnd);
      nextAudioPlayer.current.addEventListener("playing", handleBufferingEnd);
    }

    return () => {
      if (audioPlayer.current) {
        audioPlayer.current.removeEventListener("waiting", handleBufferingStart);
        audioPlayer.current.removeEventListener("loadstart", handleBufferingStart);
        audioPlayer.current.removeEventListener("canplay", handleBufferingEnd);
        audioPlayer.current.removeEventListener("playing", handleBufferingEnd);
      }
      if (nextAudioPlayer.current) {
        nextAudioPlayer.current.removeEventListener("waiting", handleBufferingStart);
        nextAudioPlayer.current.removeEventListener("loadstart", handleBufferingStart);
        nextAudioPlayer.current.removeEventListener("canplay", handleBufferingEnd);
        nextAudioPlayer.current.removeEventListener("playing", handleBufferingEnd);
      }
    };
  }, [audioPlayer.current, nextAudioPlayer.current]);

  const stopAllPlayers = () => {
    startingPlaybackRef.current = false;
    if (audioPlayer.current) {
      audioPlayer.current.pause();
      audioPlayer.current.currentTime = 0;
    }
    if (nextAudioPlayer.current) {
      nextAudioPlayer.current.pause();
      nextAudioPlayer.current.currentTime = 0;
    }
    setIsBuffering(false);
  };

  const restart = () => {
    stopAllPlayers();
    playIntentRef.current = true;
    setCurrentAyahIndex(0);
    setCurrentTime(0);
    setShouldAutoPlay(true);
    setIsUsingPrimary(true);
    transitionTriggeredRef.current = false;
    isTransitioningRef.current = false;
    seekingRef.current = false;
    setIsBuffering(false);
  };

  const playAyah = (ayahIndex: number) => {
    if (surah && ayahIndex >= 0 && ayahIndex < surah.ayahs.length) {
      stopAllPlayers();

      if (audioPlayer.current) {
        audioPlayer.current.src = "";
      }
      if (nextAudioPlayer.current) {
        nextAudioPlayer.current.src = "";
      }

      playIntentRef.current = true;
      setCurrentAyahIndex(ayahIndex);
      setCurrentTime(cumulativeDurations[ayahIndex] || 0);
      setCurrentAyahElapsedTime(0);
      setCurrentAyahTotalDuration(0);
      setShouldAutoPlay(true);
      transitionTriggeredRef.current = false;
      isTransitioningRef.current = false;
      seekingRef.current = false;
      setIsBuffering(false);
      setPlayRequestCounter((prev) => prev + 1);
    }
  };
  playAyahRef.current = playAyah;

  const pause = () => {
    playIntentRef.current = false;
    startingPlaybackRef.current = false;
    const activePlayer = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;
    if (activePlayer && !activePlayer.paused) {
      isTransitioningRef.current = false;
      activePlayer.pause();
    }
    setIsPlaying(false);
    setIsBuffering(false);
  };

  const play = () => {
    const activePlayer = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;
    if (activePlayer) {
      const atEnd =
        activePlayer.ended ||
        (Number.isFinite(activePlayer.duration) &&
          activePlayer.duration > 0 &&
          activePlayer.currentTime >= activePlayer.duration - 0.05);
      if (atEnd) {
        try {
          activePlayer.currentTime = 0;
        } catch {}
        setCurrentTime(cumulativeDurations[currentAyahIndex] || 0);
        setCurrentAyahElapsedTime(0);
        transitionTriggeredRef.current = false;
        isTransitioningRef.current = false;
        seekingRef.current = false;
        setShouldAutoPlay(true);
      }
      transitionTriggeredRef.current = false;
      playIntentRef.current = true;
      setUserInteracted(true);
      console.log("Play function called, audio element state:", {
        paused: activePlayer.paused,
        readyState: activePlayer.readyState,
        src: activePlayer.src,
      });

      playSafely(
        activePlayer,
        () => {
          setUserInteracted(true);
          setIsPlaying(true);
          setIsBuffering(false);
        },
        (error) => {
          console.error("Error playing audio:", error);
          setIsPlaying(false);
          setIsBuffering(false);
        },
      );
    }
  };

  const togglePlayPause = () => {
    console.log("Toggle clicked, current isPlaying:", isPlaying);
    if (isPlaying) {
      console.log("Pausing audio");
      pause();
    } else {
      console.log("Playing audio");
      play();
    }
  };

  const getRepeatBounds = (): { start: number; end: number } | null => {
    if (!repeatActiveRef.current || !repeatConfigRef.current) return null;
    return {
      start: repeatConfigRef.current.startAyah - 1,
      end: repeatConfigRef.current.endAyah - 1,
    };
  };

  const next = () => {
    const bounds = getRepeatBounds();
    if (bounds && currentAyahIndex >= bounds.end) return;
    if (surah && currentAyahIndex < surah.ayahs.length - 1) {
      stopAllPlayers();
      playIntentRef.current = true;
      if (repeatActiveRef.current) {
        currentRepeatCountRef.current = 0;
        setCurrentRepeatCount(0);
      }
      setCurrentAyahIndex(currentAyahIndex + 1);
      setShouldAutoPlay(true);
      setIsUsingPrimary(!isUsingPrimary);
      transitionTriggeredRef.current = false;
      isTransitioningRef.current = false;
      seekingRef.current = false;
      setCurrentAyahElapsedTime(0);
      setCurrentAyahTotalDuration(0);
      setIsBuffering(false);
    }
  };

  const previous = () => {
    const bounds = getRepeatBounds();
    if (bounds && currentAyahIndex <= bounds.start) return;
    if (currentAyahIndex > 0) {
      stopAllPlayers();
      playIntentRef.current = true;
      if (repeatActiveRef.current) {
        currentRepeatCountRef.current = 0;
        setCurrentRepeatCount(0);
      }
      setCurrentAyahIndex(currentAyahIndex - 1);
      setShouldAutoPlay(true);
      setIsUsingPrimary(!isUsingPrimary);
      transitionTriggeredRef.current = false;
      isTransitioningRef.current = false;
      seekingRef.current = false;
      setCurrentAyahElapsedTime(0);
      setCurrentAyahTotalDuration(0);
      setIsBuffering(false);
    }
  };

  const seekToAbsoluteTime = (targetTime: number): number | null => {
    if (!surah || cumulativeDurations.length === 0) return null;

    const lastAyahIndex = cumulativeDurations.length - 1;
    const totalDuration =
      cumulativeDurations[lastAyahIndex] + (ayahDurations[lastAyahIndex] || 0);
    let clamped = Math.max(0, Math.min(targetTime, totalDuration));

    let targetAyahIndex = 0;
    for (let i = cumulativeDurations.length - 1; i >= 0; i--) {
      if (clamped >= cumulativeDurations[i]) {
        targetAyahIndex = i;
        break;
      }
    }

    const bounds = getRepeatBounds();
    if (bounds) {
      const clampedIndex = Math.min(bounds.end, Math.max(bounds.start, targetAyahIndex));
      if (clampedIndex !== targetAyahIndex) {
        targetAyahIndex = clampedIndex;
        clamped = cumulativeDurations[targetAyahIndex];
      }
    }

    const timeWithinAyah = clamped - cumulativeDurations[targetAyahIndex];
    // A seek can be initiated while the element is still loading and
    // `isPlaying` has not committed; keep the user's play intent.
    const wasPlaying = playIntentRef.current || isPlaying;

    setCurrentTime(clamped);
    setCurrentAyahElapsedTime(timeWithinAyah);

    if (targetAyahIndex === currentAyahIndex) {
      const activePlayer = isUsingPrimary ? audioPlayer.current : nextAudioPlayer.current;
      if (activePlayer) {
        activePlayer.currentTime = timeWithinAyah;
      }
      // Seeking inside the current ayah never reaches applySeek, so clear the
      // flag here or progress updates and end-of-ayah transitions stay frozen.
      seekingRef.current = false;
      startingPlaybackRef.current = false;
      setIsBuffering(false);
      if (playIntentRef.current) {
        playSafely(activePlayer, () => setIsPlaying(true));
      }
      return targetAyahIndex;
    }

    const shouldUsePrimary = targetAyahIndex % 2 === 0;
    setCurrentAyahIndex(targetAyahIndex);
    setIsUsingPrimary(shouldUsePrimary);

    stopAllPlayers();
    setIsPlaying(false);
    startingPlaybackRef.current = wasPlaying;
    if (wasPlaying) setIsBuffering(true);

    const targetPlayer = shouldUsePrimary ? audioPlayer.current : nextAudioPlayer.current;
    const targetAyah = surah.ayahs[targetAyahIndex];
    const targetUrl = preferSmallerAyahAudio(targetAyah.audio, reciterId);

    const applySeek = () => {
      if (!targetPlayer) {
        seekingRef.current = false;
        return;
      }
      targetPlayer.currentTime = timeWithinAyah;
      setCurrentAyahTotalDuration(
        targetPlayer.duration || ayahDurations[targetAyahIndex] || 1,
      );
      if (wasPlaying) {
        playIntentRef.current = true;
        playSafely(
          targetPlayer,
          () => {
            startingPlaybackRef.current = false;
            setIsPlaying(true);
            setIsBuffering(false);
            seekingRef.current = false;
          },
          () => {
            startingPlaybackRef.current = false;
            setIsBuffering(false);
            seekingRef.current = false;
          },
        );
      } else {
        startingPlaybackRef.current = false;
        seekingRef.current = false;
      }
    };

    if (targetPlayer && targetAyah) {
      if (targetPlayer.src !== targetUrl) {
        targetPlayer.src = targetUrl;
        targetPlayer.load();
        targetPlayer.addEventListener("loadeddata", applySeek, {
          once: true,
        });
      } else {
        applySeek();
      }
    } else {
      seekingRef.current = false;
    }

    return targetAyahIndex;
  };

  const skipForward15 = () => {
    seekToAbsoluteTime((currentTime || 0) + 15);
  };

  const skipBackward15 = () => {
    seekToAbsoluteTime((currentTime || 0) - 15);
  };

  const handleSliderChange = (value: number) => {
    sliderValueRef.current = value;
    setCurrentTime(value);
  };

  const handleSliderMouseDown = () => {
    sliderValueRef.current = currentTime;
    setIsDragging(true);
    seekingRef.current = true;
  };

  const handleSliderMouseUp = (): number | null => {
    setIsDragging(false);

    if (!surah || cumulativeDurations.length === 0) {
      seekingRef.current = false;
      return null;
    }

    // Read the latest slider value from the ref: on a fast drag the mouseup
    // handler can run before React commits the final onChange state.
    const targetIndex = seekToAbsoluteTime(sliderValueRef.current);

    transitionTriggeredRef.current = false;
    isTransitioningRef.current = false;
    return targetIndex;
  };

  const formatTime = formatDuration;

  return {
    audioPlayer,
    nextAudioPlayer,
    currentAyahIndex,
    currentAyah: surah?.ayahs[currentAyahIndex] || null,
    totalAyahs: surah?.ayahs.length || 0,
    isPlaying,
    restart,
    playAyah,
    pause,
    play,
    togglePlayPause,
    next,
    previous,
    skipForward15,
    skipBackward15,
    isLastAyah: surah ? currentAyahIndex >= surah.ayahs.length - 1 : false,
    isFirstAyah: currentAyahIndex === 0,
    currentTime,
    duration,
    isDragging,
    handleSliderChange,
    handleSliderMouseDown,
    handleSliderMouseUp,
    formatTime,
    isBuffering,
    currentAyahElapsedTime,
    currentAyahTotalDuration,
    currentRepeatCount,
  };
}
