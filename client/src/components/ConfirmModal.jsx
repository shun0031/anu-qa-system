/**
 * ==============================================================================
 * ไฟล์: client/src/components/ConfirmModal.jsx
 * หน้าที่: หน้าต่างยืนยันการทำรายการสำคัญซ้ำอีกครั้งก่อนดำเนินการจริง (Confirmation Modal)
 * ==============================================================================
 */

import React from 'react';
import { CheckCircle2, AlertTriangle, HelpCircle, X } from 'lucide-react';

const VARIANT_STYLES = {
  primary: {
    iconWrap: 'bg-blue-100 border-blue-300 text-blue-700',
    button: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-200',
    Icon: HelpCircle
  },
  success: {
    iconWrap: 'bg-emerald-100 border-emerald-300 text-emerald-700',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-200',
    Icon: CheckCircle2
  },
  warning: {
    iconWrap: 'bg-amber-100 border-amber-300 text-amber-700',
    button: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-200',
    Icon: AlertTriangle
  },
  danger: {
    iconWrap: 'bg-rose-100 border-rose-300 text-rose-700',
    button: 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-200',
    Icon: AlertTriangle
  }
};

const ConfirmModal = ({
  isOpen,
  title = 'ยืนยันการทำรายการ',
  message = 'คุณต้องการดำเนินการรายการนี้ใช่หรือไม่?',
  confirmText = 'ยืนยัน',
  cancelText = 'ยกเลิก',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel
}) => {
  if (!isOpen) return null;

  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const Icon = style.Icon;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-slate-200 w-full max-w-md p-6 space-y-5 relative">
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition disabled:opacity-40"
          title="ปิด"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <div className={`w-11 h-11 rounded-2xl border-2 flex items-center justify-center flex-shrink-0 ${style.iconWrap}`}>
            <Icon className="w-6 h-6 stroke-[2.3]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-black text-slate-900 leading-snug">
              {title}
            </h3>
            <div className="text-xs sm:text-sm font-medium text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">
              {message}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black text-white shadow-md focus:outline-none focus:ring-4 transition disabled:opacity-50 ${style.button}`}
          >
            {loading ? 'กำลังดำเนินการ...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
