"use client";

import dynamic from "next/dynamic";
import Navbar from "./navbar/Navbar";
import Footer from "./footer/Footer";
import BottomNav from "./navigation/BottomNav";
import OfflineDownloadBanner from "@/components/offline/OfflineDownloadBanner";
import { BottomNavProvider } from "@/context/navigation/BottomNavContext";
import { usePathname } from "next/navigation";
import { stripLocaleFromPathname } from "@/lib/i18n";

const FOOTER_EXCLUDED_ROUTES = ["/more"];

const AudioPlayer = dynamic(
  () =>
    import("../general/audio-player/AudioPlayer").then((module) => module.AudioPlayer),
  { ssr: false },
);

export default function PageLayout({ children }: { children: React.ReactNode }) {
  const currentPath = usePathname();
  const listenPlayPage = /\/listen-quran\/reciter\/[^/]+\/[^/]+/.test(currentPath);
  const pathWithoutLocale = stripLocaleFromPathname(currentPath);
  const hideFooter = listenPlayPage || FOOTER_EXCLUDED_ROUTES.includes(pathWithoutLocale);

  return (
    <BottomNavProvider>
      <div
        className={`flex flex-col ${listenPlayPage ? "h-screen overflow-hidden" : "min-h-screen"}`}
      >
        <Navbar />
        <main className="flex-1 flex flex-col">{children}</main>
        <BottomNav />
        <OfflineDownloadBanner />
        <AudioPlayer />
        {!hideFooter && <Footer />}
      </div>
    </BottomNavProvider>
  );
}
