"use client";

import { useEffect, useState } from "react";
import { Download, X, MonitorDown, Share, CheckCircle2 } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PWAInstall() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [ios, setIos] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || window.matchMedia("(display-mode: minimal-ui)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setMessage("");
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      setShowGuide(false);
      setMessage("ติดตั้ง PLAYMUSIC เรียบร้อยแล้ว");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(registration => registration.update().catch(() => undefined))
        .catch(error => console.warn("PLAYMUSIC service worker:", error));
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (prompting) return;
    if (!installEvent) {
      setShowGuide(value => !value);
      return;
    }
    setPrompting(true);
    setMessage("");
    try {
      const promptEvent = installEvent;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setShowGuide(false);
      } else {
        setMessage("ยังไม่ได้ติดตั้ง คุณสามารถกดติดตั้งอีกครั้งได้");
      }
      setInstallEvent(null);
    } catch (error) {
      console.error("PLAYMUSIC install prompt failed:", error);
      setMessage("เบราว์เซอร์ยังไม่พร้อมแสดงหน้าต่างติดตั้ง กรุณาใช้เมนูเบราว์เซอร์");
      setShowGuide(true);
    } finally {
      setPrompting(false);
    }
  };

  if (installed) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[70] max-w-[calc(100vw-2rem)]">
      {showGuide && (
        <div className="mb-3 w-[min(350px,calc(100vw-2rem))] rounded-2xl border border-violet-300/20 bg-[#111827]/95 p-4 text-sm text-slate-200 shadow-2xl backdrop-blur-xl" role="status" aria-live="polite">
          <div className="mb-2 flex items-center justify-between gap-3">
            <strong className="flex items-center gap-2"><MonitorDown size={17} className="text-violet-300" /> วิธีติดตั้ง PLAYMUSIC</strong>
            <button type="button" onClick={() => setShowGuide(false)} aria-label="ปิด" className="rounded-lg p-1 text-slate-400 hover:bg-white/10"><X size={16}/></button>
          </div>
          {ios ? (
            <p className="leading-6">เปิดเว็บไซต์นี้ด้วย Safari แล้วกดปุ่ม <Share size={14} className="inline"/> แชร์ จากนั้นเลือก <b>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</b></p>
          ) : (
            <p className="leading-6">บนคอมพิวเตอร์ ให้กดไอคอนติดตั้งที่ด้านขวาของแถบที่อยู่ หรือเปิดเมนู ⋮ ของ Chrome/Edge แล้วเลือก <b>ติดตั้ง PLAYMUSIC</b> หากไม่พบเมนู ให้โหลดหน้าเว็บใหม่ผ่าน HTTPS</p>
          )}
          {message && <p className="mt-2 text-amber-300">{message}</p>}
        </div>
      )}
      <button
        type="button"
        onClick={install}
        disabled={prompting}
        className="inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:bg-violet-500 disabled:cursor-wait disabled:opacity-70"
        aria-label="ติดตั้ง PLAYMUSIC"
      >
        {installed ? <CheckCircle2 size={17}/> : <Download size={17}/>}
        {prompting ? "กำลังเปิดหน้าต่างติดตั้ง..." : "ติดตั้ง PLAYMUSIC"}
      </button>
    </div>
  );
}
