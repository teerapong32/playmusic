"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { HeartHandshake, X } from "lucide-react";

function tlv(tag: string, value: string) {
  return tag + String(value.length).padStart(2, "0") + value;
}
function crc16ccitt(value: string) {
  let crc = 0xffff;
  for (let i = 0; i < value.length; i++) {
    crc ^= value.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function makePromptPayPayload(phone: string) {
  const digits = phone.replace(/\\D/g, "");
  const normalized = digits.startsWith("0") ? "0066" + digits.slice(1) : digits;
  const merchantInfo = tlv("00", "A000000677010111") + tlv("01", normalized);
  const payload = tlv("00", "01") + tlv("01", "11") + tlv("29", merchantInfo) + tlv("53", "764") + tlv("58", "TH") + "6304";
  return payload + crc16ccitt(payload);
}

export function SupportButton() {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-[0_8px_30px_rgba(16,185,129,.35)] transition hover:-translate-y-1 hover:bg-emerald-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300" aria-label="สนับสนุนผู้พัฒนาระบบ">
      <HeartHandshake size={19}/><span>สนับสนุนผู้พัฒนา</span>
    </button>
    {open && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
      <section role="dialog" aria-modal="true" aria-labelledby="support-title" className="relative w-full max-w-sm rounded-3xl border border-emerald-300/20 bg-[#101827] p-6 text-center shadow-2xl" onClick={event => event.stopPropagation()}>
        <button type="button" onClick={() => setOpen(false)} className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="ปิด"><X size={19}/></button>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300"><HeartHandshake size={30}/></div>
        <h2 id="support-title" className="mt-4 text-xl font-black text-white">สนับสนุนผู้พัฒนาระบบ</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">ร่วมสนับสนุนค่าใช้จ่ายและการพัฒนา PLAYMUSIC ให้ดียิ่งขึ้น</p>
        <div className="mx-auto mt-5 inline-block rounded-2xl bg-white p-4"><QRCodeSVG value={makePromptPayPayload("0857243350")} size={220} level="M" includeMargin/></div>
        <div className="mt-4 text-xs font-semibold tracking-wide text-emerald-300">PROMPTPAY</div>
        <div className="mt-2 text-base font-black text-white">ว่าที่ร.ต.ธีรพงศ์ พรหมวัง</div>
        <div className="mt-1 text-lg font-black tracking-wider text-white">085-724-3350</div>
        <p className="mt-2 text-[11px] text-slate-500">สแกน QR ด้วยแอปธนาคาร และตรวจสอบชื่อผู้รับก่อนยืนยันการโอน</p>
      </section>
    </div>}
  </>;
}
