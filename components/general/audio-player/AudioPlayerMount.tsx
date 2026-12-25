"use client";

import dynamic from "next/dynamic";

import { useQuranAudio } from "@/context/features/QuranAudioContext";
import { useListenAudio } from "@/context/features/ListenAudioContext";
import { useRadioPlayer } from "@/hooks/radio";

const AudioPlayer = dynamic(
  () => import("./AudioPlayer").then((module) => module.AudioPlayer),
  { ssr: false },
);

/**
 * Keep the audio player chunk off the first visit. It is loaded as soon as a
 * read, listen, or radio player becomes active (including a restored session).
 */
export function AudioPlayerMount() {
  const { isPlayerVisible } = useQuranAudio();
  const { track } = useListenAudio();
  const { currentStation } = useRadioPlayer();

  if (!isPlayerVisible && !track && !currentStation) return null;

  return <AudioPlayer />;
}
