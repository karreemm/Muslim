"use client";

import {
  IconLoader2,
  IconPlayerPause,
  IconPlayerPlay,
  IconVolume,
  IconVolumeOff,
  IconX,
} from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";
import PlayerIconButton from "@/components/general/PlayerIconButton";
import PlayerProgress from "@/components/player/PlayerProgress";
import PlayerShell from "@/components/player/PlayerShell";
import { useLanguage } from "@/context/general/LanguageContext";
import { useTranslation } from "@/hooks/general/useTranslation";
import { useRadioPlayer } from "@/hooks/radio";

function RadioModePlayer() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const {
    currentStation,
    isPlaying,
    isConnecting,
    isMuted,
    togglePlayPause,
    toggleMute,
    stop,
  } = useRadioPlayer();

  if (!currentStation) return null;

  const isArabic = language === "ar";
  const name = isArabic ? currentStation.nameAr : currentStation.nameEn;

  return (
    <PlayerShell
      info={{ title: name, subtitle: t("radio.player.liveBroadcast") }}
      progress={
        <PlayerProgress
          currentTime={1}
          duration={1}
          onSeek={() => {}}
          showTimes={false}
          disabled
        />
      }
      desktopTransport={
        <PlayerIconButton
          onClick={togglePlayPause}
          tooltip={
            isPlaying ? t("listenQuran.player.pause") : t("listenQuran.player.play")
          }
          className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:scale-105"
        >
          <AppIcon
            icon={
              isConnecting ? IconLoader2 : isPlaying ? IconPlayerPause : IconPlayerPlay
            }
            className={`text-xl ${isConnecting ? "animate-spin" : ""}`}
          />
        </PlayerIconButton>
      }
      desktopActions={
        <>
          <PlayerIconButton
            onClick={toggleMute}
            tooltip={
              isMuted ? t("listenQuran.player.unmute") : t("listenQuran.player.mute")
            }
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${isMuted ? "text-destructive bg-destructive/10" : "text-muted-foreground hover:text-primary hover:bg-secondary hover:scale-110"}`}
          >
            <AppIcon icon={isMuted ? IconVolumeOff : IconVolume} className="text-sm" />
          </PlayerIconButton>

          <div className="w-px h-5 bg-border mx-1" />

          <PlayerIconButton
            onClick={stop}
            tooltip={t("listenQuran.player.close")}
            className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-200 hover:rotate-90 ml-1"
          >
            <AppIcon icon={IconX} className="text-base" />
          </PlayerIconButton>
        </>
      }
      mobileControls={{
        onToggle: togglePlayPause,
        isPlaying,
        isBuffering: isConnecting,
        playTooltip: isPlaying
          ? t("listenQuran.player.pause")
          : t("listenQuran.player.play"),
        close: { onClick: stop, tooltip: t("listenQuran.player.close") },
      }}
      mobileMenuOpen={false}
    />
  );
}

export default RadioModePlayer;
