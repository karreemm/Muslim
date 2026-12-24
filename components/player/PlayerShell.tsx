"use client";

import { useEffect, useRef } from "react";

import PlayerInfo from "./PlayerInfo";
import PlayerMobileControls, {
  type PlayerMobileControlsProps,
} from "./PlayerMobileControls";

export interface PlayerShellInfo {
  title: string;
  subtitle: React.ReactNode;
  href?: string;
  onClick?: () => void;
  subtitleHref?: string;
  subtitleOnClick?: () => void;
}

interface PlayerShellProps {
  info: PlayerShellInfo;
  banner?: React.ReactNode;
  progress?: React.ReactNode;
  desktopTransport: React.ReactNode;
  desktopActions: React.ReactNode;
  mobileControls: PlayerMobileControlsProps;
  mobileMenu?: React.ReactNode;
  mobileMenuOpen: boolean;
  floatingMenu?: React.ReactNode;
}

/**
 * The single layout used by every audio mode: shared container, info block,
 * centered desktop transport, right-hand actions, and the mobile transport row.
 * Source-specific controls are passed as slots so the order and spacing cannot
 * drift between read, listen, and radio.
 */
export default function PlayerShell({
  info,
  banner,
  progress,
  desktopTransport,
  desktopActions,
  mobileControls,
  mobileMenu,
  mobileMenuOpen,
  floatingMenu,
}: PlayerShellProps) {
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = shellRef.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty(
        "--audio-player-height",
        `${element.getBoundingClientRect().height}px`,
      );
    };
    update();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(update)
        : null;
    observer?.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--audio-player-height");
    };
  }, []);

  return (
    <div
      ref={shellRef}
      data-audio-player=""
      className="fixed inset-x-0 bottom-[var(--bottom-nav-height)] z-[200] border-t border-border/50 bg-background/90 shadow-player backdrop-blur-2xl"
    >
      {banner}
      {progress}

      <div className="mx-auto w-full max-w-7xl px-4 py-2.5">
        <div className="flex items-center justify-between gap-3 md:hidden">
          <div className="min-w-0 flex-1 pe-2">
            <PlayerInfo
              mobile
              title={info.title}
              subtitle={info.subtitle}
              href={info.href}
              onClick={info.onClick}
              subtitleHref={info.subtitleHref}
              subtitleOnClick={info.subtitleOnClick}
            />
          </div>
          <PlayerMobileControls {...mobileControls} />
        </div>

        <div className="relative hidden items-center justify-between gap-4 md:flex">
          <div className="min-w-0 flex-1 pe-4">
            <PlayerInfo
              title={info.title}
              subtitle={info.subtitle}
              href={info.href}
              onClick={info.onClick}
              subtitleHref={info.subtitleHref}
              subtitleOnClick={info.subtitleOnClick}
            />
          </div>

          <div
            dir="ltr"
            className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2"
          >
            {desktopTransport}
          </div>

          <div className="flex shrink-0 items-center gap-1">{desktopActions}</div>
        </div>

        {mobileMenuOpen ? mobileMenu : null}
      </div>

      {floatingMenu}
    </div>
  );
}
