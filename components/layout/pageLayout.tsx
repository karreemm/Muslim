"use client";

import dynamic from "next/dynamic";
import Navbar from "./navbar/Navbar";
import Footer from "./footer/Footer";
import BottomNav from "./navigation/BottomNav";
import { BottomNavProvider } from "@/context/navigation/BottomNavContext";
import { usePathname } from "next/navigation";

const AudioPlayer = dynamic(
  () =>
    import("../general/audio-player/AudioPlayer").then((module) => module.AudioPlayer),
  { ssr: false },
);

export default function PageLayout({ children }: { children: React.ReactNode }) {
  const currentPath = usePathname();
  const listenPlayPage = /\/listen-quran\/reciter\/[^/]+\/[^/]+/.test(currentPath);

  return (
    <BottomNavProvider>
      <div
        className={`flex flex-col ${listenPlayPage ? "h-screen overflow-hidden" : "min-h-screen"}`}
      >
        <Navbar />
        <main className="flex-1 flex flex-col">{children}</main>
        <BottomNav />
        <AudioPlayer />
        {!listenPlayPage && <Footer />}
      </div>
    </BottomNavProvider>
  );
}
