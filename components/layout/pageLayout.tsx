"use client";

import dynamic from "next/dynamic";
import Navbar from "./navbar/Navbar";
import Footer from "./footer/Footer";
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
    <div
      className={`flex flex-col ${listenPlayPage ? "h-screen overflow-hidden" : "min-h-screen"}`}
    >
      <Navbar />
      <main className="flex-1 flex flex-col">{children}</main>
      <AudioPlayer />
      {!listenPlayPage && <Footer />}
    </div>
  );
}
