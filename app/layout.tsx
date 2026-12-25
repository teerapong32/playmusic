import type { Metadata } from "next";
import { Prompt } from "next/font/google";
import "./globals.css";
import { PWAInstall } from "@/components/PWAInstall";

const prompt = Prompt({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap"
});

export const metadata: Metadata = {
  title: "PLAYMUSIC — Shared YouTube Music",
  description: "ค้นหาเพลง จัดคิว และควบคุมเครื่องเล่นจากทุกอุปกรณ์",
  manifest: "/manifest.json",
  applicationName: "PLAYMUSIC",
  appleWebApp: {
    capable: true,
    title: "PLAYMUSIC",
    statusBarStyle: "black-translucent"
  },
  icons: {
    icon: [{ url: "/icons/playmusic.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/playmusic.svg", type: "image/svg+xml" }]
  },
  themeColor: "#080b14"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body className={prompt.className}>{children}<PWAInstall /></body></html>;
}
