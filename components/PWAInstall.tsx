"use client";

import { useEffect, useState } from "react";
import { Download, X, MonitorDown, Share } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PWAInstall() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(error => {
        console.warn("PLAYMUSIC: ไม่สามารถเปิดโหมดออฟไลน์ได้", error);
      });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvent) {
      setShowGuide(value => !value);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  if (installed) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[70] max-w-[calc(100vw-2rem)]">
      {showGuide && (
        <div className="mb-3 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-violet-300/20 bg-[#111827]/95 p-4 text-sm text-slate-200 shadow-2xl backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between gap-3">
            <strong className="flex items-center gap-2"><MonitorDown size={17} className="text-violet-300" /> วิธีติดตั้ง PLAYMUSIC</strong>
            <button onClick={() => setShowGuide(false)} aria-label="ปิด" className="rounded-lg p-1 text-slate-400 hover:bg-white/10"><X size={16}/></button>
          </div>
          {ios ? (
            <p className="leading-6">เปิดเว็บไซต์นี้ด้วย Safari แล้วกดปุ่ม <Share size={14} className="inline"/> แชร์ จากนั้นเลือก <b>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</b></p>
          ) : (
            <p className="leading-6">เปิดเมนู ⋮ ของ Chrome หรือ Edge แล้วเลือก <b>ติดตั้ง PLAYMUSIC</b> หรือ <b>Install page as app</b> หากยังไม่เห็นเมนู ให้ตรวจสอบว่าเปิดเว็บไซต์ผ่าน HTTPS</p>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:bg-violet-500"
        aria-label="ติดตั้ง PLAYMUSIC"
      >
        <Download size={17}/>
        ติดตั้ง PLAYMUSIC
      </button>
    </div>
  );
}
