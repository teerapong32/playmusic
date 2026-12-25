"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("PLAYMUSIC client error:", error);
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#080b14] p-6 text-slate-100">
      <section className="w-full max-w-xl rounded-2xl border border-rose-400/20 bg-white/[.04] p-6 shadow-2xl">
        <div className="text-xs font-bold tracking-[.2em] text-rose-300">PLAYMUSIC ERROR</div>
        <h1 className="mt-3 text-2xl font-black">หน้าเว็บเกิดข้อผิดพลาด</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          ระบบแสดงรายละเอียดด้านล่างเพื่อให้ตรวจแก้ได้ตรงจุด โดยไม่ต้องเปิด Developer Console
        </p>
        <pre className="mt-5 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/40 p-4 text-xs leading-5 text-rose-200">
          {error.message || "ไม่พบรายละเอียดข้อผิดพลาด"}
          {"\n\n"}
          {error.stack || "ไม่พบ Stack Trace"}
        </pre>
        {error.digest && <p className="mt-2 text-xs text-slate-500">รหัสข้อผิดพลาด: {error.digest}</p>}
        <button
          type="button"
          onClick={() => reset()}
          className="mt-5 rounded-xl bg-violet-500 px-5 py-3 text-sm font-bold text-white hover:bg-violet-400"
        >
          ลองโหลดหน้าอีกครั้ง
        </button>
      </section>
    </main>
  );
}
