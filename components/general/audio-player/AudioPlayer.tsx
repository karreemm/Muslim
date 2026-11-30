"use client";

import { useListenAudio } from "@/context/features/ListenAudioContext";
import { useRadioPlayer } from "@/hooks/radio";
import ReadPlayer from "./ReadPlayer";
import ListenPlayer from "./ListenPlayer";
import RadioPlayerView from "./RadioPlayerView";

export const AudioPlayer = () => {
  const { track } = useListenAudio();
  const { currentStation } = useRadioPlayer();

  if (track) return <ListenPlayer />;
  if (currentStation) return <RadioPlayerView />;
  return <ReadPlayer />;
};
