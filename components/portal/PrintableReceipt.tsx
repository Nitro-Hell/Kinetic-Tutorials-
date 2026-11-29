'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export interface ReceiptData {
  receiptNumber: string;
  studentName: string;
  rollNumber: string;
  currentClass: string;
  paymentDate: string;
  amountPaid: number;
  balanceAfter: number;
  paymentMethod: string;
  referenceNote?: string | null;
  isVoided?: boolean;
  voidReason?: string | null;
}

export function PrintableReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-xl bg-white text-slate-900 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 no-print">
          <span className="text-xs font-semibold text-slate-500">Printable Official Fee Receipt</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close receipt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="pt-5 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-950">
                KINETIC TUTORIALS
              </h2>
              <p className="text-xs text-slate-600 mt-1">{INSTITUTE_INFO.fullAddress}</p>
              <p className="text-xs font-mono text-slate-700 mt-0.5">
                Contact: {INSTITUTE_INFO.phone} · ID: {INSTITUTE_INFO.brandId}
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-slate-500">RECEIPT NO.</div>
              <div className="font-mono text-sm font-bold text-slate-950">
                {receipt.receiptNumber}
              </div>
              <div className="text-xs font-mono text-slate-600 mt-1">
                Date: {receipt.paymentDate}
              </div>
            </div>
          </div>

          {receipt.isVoided && (
            <div className="rounded-lg bg-red-50 border border-red-300 px-4 py-2.5 text-xs text-red-800 font-semibold">
              VOIDED RECEIPT — Reason: {receipt.voidReason || 'Voided by Institute Owner'}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Student Name</div>
              <div className="font-semibold text-slate-950">{receipt.studentName}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Roll Number &amp; Class</div>
              <div className="font-mono font-semibold text-slate-950">
                {receipt.rollNumber || '—'} · {receipt.currentClass}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Payment Mode (Offline)</div>
              <div className="font-medium text-slate-900">{receipt.paymentMethod}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Remarks</div>
              <div className="text-slate-800 text-xs">{receipt.referenceNote || 'Office Fee Counter'}</div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Amount Received</span>
              <span className="font-mono text-lg font-bold text-slate-950 tabular-nums">
                ₹{receipt.amountPaid.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-600">Remaining Balance After Payment</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                ₹{receipt.balanceAfter.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="pt-6 flex items-end justify-between text-xs text-slate-500">
            <p>Computer-generated auditable fee receipt. Offline payment record.</p>
            <div className="text-right">
              <div className="w-36 border-b border-slate-400 mb-1" />
              <span>Authorised Signatory</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
