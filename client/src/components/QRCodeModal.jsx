/**
 * ==============================================================================
 * ไฟล์: client/src/components/QRCodeModal.jsx
 * หน้าที่: หน้าต่างแสดง QR Code สำหรับสแกนเข้าสู่ระบบผ่านสมาร์ตโฟนและแท็บเล็ต
 * ระบบจัดเก็บข้อมูลและหลักฐานอ้างอิง AUN-QA Version 4.0
 * ==============================================================================
 */

import React, { useState } from 'react';
import { X, QrCode, Copy, Check, Download, ExternalLink, Smartphone } from 'lucide-react';
import qrImg from '../assets/qr-code.png';

const QRCodeModal = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const websiteUrl = 'https://anu-qa-system.onrender.com';

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(websiteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-slate-200 w-full max-w-sm p-6 space-y-5 relative my-auto">
        {/* ปุ่มปิด Modal */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition focus:outline-none"
          title="ปิดหน้าต่าง"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>

        {/* ส่วนหัว Modal */}
        <div className="text-center pt-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 border-2 border-blue-200 flex items-center justify-center text-blue-600 mb-3 shadow-xs">
            <QrCode className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            สแกน QR Code เข้าสู่ระบบ
          </h2>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            เปิดกล้องมือถือหรือแอป LINE เพื่อเข้าใช้งานทันที
          </p>
        </div>

        {/* รูป QR Code */}
        <div className="flex justify-center p-3 bg-slate-50 border-2 border-slate-200 rounded-2xl shadow-inner">
          <div className="p-3 bg-white rounded-xl shadow-xs border border-slate-200">
            <img
              src={qrImg}
              alt="AUN-QA QR Code"
              className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
            />
          </div>
        </div>

        {/* ลิงก์เว็บไซต์และปุ่มคัดลอก */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 p-2.5 bg-slate-100 rounded-xl border border-slate-200 text-xs">
            <span className="font-mono text-slate-700 font-bold truncate flex-1 select-all">
              {websiteUrl}
            </span>
            <button
              onClick={handleCopy}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-lg border border-slate-300 shadow-2xs flex items-center gap-1 transition flex-shrink-0"
              title="คัดลอกลิงก์"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span className="text-emerald-700 font-black">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-600" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>
          </div>

          {/* ปุ่มดาวน์โหลดภาพ QR Code */}
          <div className="flex gap-2">
            <a
              href={qrImg}
              download="anu-qa-qrcode.png"
              className="flex-1 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-black shadow-xs flex items-center justify-center gap-1.5 transition"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>ดาวน์โหลดรูปภาพ</span>
            </a>
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-black border border-slate-300 shadow-2xs flex items-center justify-center transition"
              title="เปิดลิงก์ในแท็บใหม่"
            >
              <ExternalLink className="w-4 h-4 stroke-[2.5]" />
            </a>
          </div>
        </div>

        {/* คำแนะนำ */}
        <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-2xl flex items-center gap-2 text-xs text-blue-900 font-semibold">
          <Smartphone className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>รองรับการใช้งานเต็มรูปแบบบนสมาร์ตโฟนและแท็บเล็ต</span>
        </div>
      </div>
    </div>
  );
};

export default QRCodeModal;
